/**
 * Patient API routes — CRUD + user linking
 */

import type { Patient } from "../../src/fhir-types/hl7-fhir-r4-core/Patient";
import type { PhrUser } from "../../src/fhir-types/phr-custom/PhrUser";
import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError, jsonResponse, toFhirDate } from "../helpers";
import { addPatientIdToSessions, getSession } from "../middleware/session";
import type { Router } from "../router";

const LINK_URL = "urn:oid:phr:patient-link";

type RelationshipType = "self" | "family" | "caregiver" | "guardian";

interface PatientLink {
	patientId: string;
	isPrimary: boolean;
	relationship: RelationshipType;
}

function getPatientLinks(user: PhrUser): PatientLink[] {
	return (user.extension ?? [])
		.filter((ext) => ext.url === LINK_URL)
		.map((ext) => {
			const ref = ext.extension?.find((e) => e.url === "resource")
				?.valueReference?.reference;
			const isPrimary =
				ext.extension?.find((e) => e.url === "isPrimary")?.valueBoolean ??
				false;
			const relationship =
				(ext.extension?.find((e) => e.url === "relationship")
					?.valueCode as RelationshipType) ?? "self";
			const patientId = ref?.replace("Patient/", "") ?? "";
			return { patientId, isPrimary, relationship };
		})
		.filter((l) => l.patientId);
}

function buildPatientLink(
	patientId: string,
	isPrimary: boolean,
	relationship: RelationshipType = "self",
): NonNullable<PhrUser["extension"]>[number] {
	return {
		url: LINK_URL,
		extension: [
			{
				url: "resource",
				valueReference: { reference: `Patient/${patientId}` },
			},
			{ url: "isPrimary", valueBoolean: isPrimary },
			{ url: "relationship", valueCode: relationship },
		],
	};
}

function rebuildExtensions(
	user: PhrUser,
	links: PatientLink[],
): NonNullable<PhrUser["extension"]> {
	const otherExts = (user.extension ?? []).filter(
		(ext) => ext.url !== LINK_URL,
	);
	const linkExts = links.map((l) =>
		buildPatientLink(l.patientId, l.isPrimary, l.relationship),
	);
	return [...otherExts, ...linkExts];
}

export function registerPatientRoutes(router: Router) {
	// GET /api/patients — list patients with link metadata
	router.get("/api/patients", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", session.id);
			const links = getPatientLinks(user);

			if (links.length === 0) {
				return jsonResponse({ patients: [], primaryId: null });
			}

			const patients: Array<{
				patient: Patient;
				isPrimary: boolean;
				relationship: RelationshipType;
			}> = [];
			let primaryId: string | null = null;

			for (const link of links) {
				try {
					const patient = await aidbox.get<Patient>("Patient", link.patientId);
					patients.push({
						patient,
						isPrimary: link.isPrimary,
						relationship: link.relationship,
					});
					if (link.isPrimary) primaryId = link.patientId;
				} catch {
					// Patient may have been deleted
				}
			}

			return jsonResponse({ patients, primaryId });
		});
	});

	// GET /api/patients/:id — get single patient
	router.get("/api/patients/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const url = new URL(req.url);
		const id = url.pathname.split("/").pop() ?? "";

		return withAidboxUser(session.username, async () => {
			const patient = await aidbox.get<Patient>("Patient", id);
			return jsonResponse(patient);
		});
	});

	// POST /api/patients — create patient and link to user
	router.post("/api/patients", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const body = (await req.json()) as {
			givenName: string;
			familyName: string;
			birthDate?: string;
			gender?: string;
			phone?: string;
			email?: string;
			relationship?: RelationshipType;
		};

		if (!body.givenName || !body.familyName) {
			return jsonError("Given name and family name are required");
		}

		return withAidboxUser(session.username, async () => {
			const telecom: Patient["telecom"] = [];
			if (body.phone) telecom.push({ system: "phone", value: body.phone });
			if (body.email) telecom.push({ system: "email", value: body.email });

			const birthDate = toFhirDate(body.birthDate);

			const patient = await aidbox.create<Patient>({
				resourceType: "Patient",
				name: [{ given: [body.givenName], family: body.familyName }],
				birthDate,
				gender: body.gender || undefined,
				telecom: telecom.length > 0 ? telecom : undefined,
				active: true,
			});

			const user = await aidbox.get<PhrUser>("PhrUser", session.id);
			const existingLinks = getPatientLinks(user);
			const isPrimary = existingLinks.length === 0;

			existingLinks.push({
				patientId: patient.id ?? "",
				isPrimary,
				relationship: body.relationship ?? "self",
			});

			await aidbox.update({
				...user,
				id: session.id,
				extension: rebuildExtensions(user, existingLinks),
			} as PhrUser & { id: string });

			// Update active sessions so patient access works immediately
			await addPatientIdToSessions(session.id, patient.id ?? "");

			return jsonResponse(patient, 201);
		});
	});

	// PUT /api/patients/:id — update patient
	router.put("/api/patients/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const url = new URL(req.url);
		const id = url.pathname.split("/").pop() ?? "";

		const body = (await req.json()) as {
			givenName?: string;
			familyName?: string;
			birthDate?: string;
			gender?: string;
			phone?: string;
			email?: string;
			relationship?: RelationshipType;
		};

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<Patient>("Patient", id);

			const telecom: NonNullable<Patient["telecom"]> = [];
			if (body.phone) telecom.push({ system: "phone", value: body.phone });
			if (body.email) telecom.push({ system: "email", value: body.email });

			const updated: Patient & { id: string } = {
				...existing,
				id,
				name: [
					{
						given: body.givenName
							? [body.givenName]
							: existing.name?.[0]?.given,
						family: body.familyName || existing.name?.[0]?.family,
					},
				],
				birthDate: toFhirDate(body.birthDate) ?? existing.birthDate,
				gender: body.gender || existing.gender || undefined,
				telecom: telecom.length > 0 ? telecom : existing.telecom,
			};

			const result = await aidbox.update(updated);

			// Update relationship if provided
			if (body.relationship) {
				const user = await aidbox.get<PhrUser>("PhrUser", session.id);
				const links = getPatientLinks(user);
				const link = links.find((l) => l.patientId === id);
				if (link) {
					link.relationship = body.relationship;
					await aidbox.update({
						...user,
						id: session.id,
						extension: rebuildExtensions(user, links),
					} as PhrUser & { id: string });
				}
			}

			return jsonResponse(result);
		});
	});

	// PUT /api/patients/:id/primary — set as primary patient
	router.put("/api/patients/:id/primary", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const id = parts[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", session.id);
			const links = getPatientLinks(user);

			if (!links.some((l) => l.patientId === id)) {
				return jsonError("Patient not linked to user", 404);
			}

			for (const link of links) {
				link.isPrimary = link.patientId === id;
			}

			await aidbox.update({
				...user,
				id: session.id,
				extension: rebuildExtensions(user, links),
			} as PhrUser & { id: string });

			return jsonResponse({ ok: true });
		});
	});

	// DELETE /api/patients/:id/link — unlink patient from user
	router.delete("/api/patients/:id/link", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const id = parts[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", session.id);
			let links = getPatientLinks(user);

			const wasRemoved = links.some((l) => l.patientId === id);
			links = links.filter((l) => l.patientId !== id);

			// If removed patient was primary, make first remaining primary
			if (wasRemoved && links.length > 0 && !links.some((l) => l.isPrimary)) {
				const first = links[0];
				if (first) first.isPrimary = true;
			}

			await aidbox.update({
				...user,
				id: session.id,
				extension: rebuildExtensions(user, links),
			} as PhrUser & { id: string });

			return jsonResponse({ ok: true });
		});
	});
}
