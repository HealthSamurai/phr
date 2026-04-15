/**
 * Health record API routes — Problems, Medications, Allergies
 */

import type { AllergyIntolerance } from "../../src/fhir-types/hl7-fhir-r4-core/AllergyIntolerance";
import type { Condition } from "../../src/fhir-types/hl7-fhir-r4-core/Condition";
import type { Encounter } from "../../src/fhir-types/hl7-fhir-r4-core/Encounter";
import type { FamilyMemberHistory } from "../../src/fhir-types/hl7-fhir-r4-core/FamilyMemberHistory";
import type { MedicationStatement } from "../../src/fhir-types/hl7-fhir-r4-core/MedicationStatement";
import type { Observation } from "../../src/fhir-types/hl7-fhir-r4-core/Observation";
import type { Procedure } from "../../src/fhir-types/hl7-fhir-r4-core/Procedure";
import { aidbox, withAidboxUser } from "../aidbox";
import {
	jsonError,
	jsonResponse,
	sanitizeText,
	toFhirDate,
	validateEnum,
} from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";

export function registerHealthRecordRoutes(router: Router) {
	// ==================== PROBLEMS (Condition) ====================

	// GET /api/patients/:patientId/problems
	router.get("/api/patients/:patientId/problems", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Condition", {
				subject: `Patient/${patientId}`,
				_sort: "-recorded-date",
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter((r): r is Condition => r?.resourceType === "Condition") ?? [];
			return jsonResponse(items);
		});
	});

	// POST /api/patients/:patientId/problems
	router.post("/api/patients/:patientId/problems", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";
		const body = (await req.json()) as {
			display: string;
			clinicalStatus?: string;
			onsetDate?: string;
		};

		const display = sanitizeText(body.display);
		if (!display) return jsonError("Display name is required");

		const clinicalStatus = validateEnum(
			body.clinicalStatus,
			[
				"active",
				"recurrence",
				"relapse",
				"inactive",
				"remission",
				"resolved",
			] as const,
			"active",
		);

		return withAidboxUser(session.username, async () => {
			const condition: Condition = {
				resourceType: "Condition",
				subject: { reference: `Patient/${patientId}` },
				code: { text: display },
				clinicalStatus: {
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/condition-clinical",
							code: clinicalStatus ?? "active",
						},
					],
				},
				onsetDateTime: toFhirDate(body.onsetDate),
				recordedDate: new Date().toISOString().split("T")[0],
			};
			const result = await aidbox.create(condition);
			return jsonResponse(result, 201);
		});
	});

	// PUT /api/patients/:patientId/problems/:id
	router.put("/api/patients/:patientId/problems/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const id = parts[5] ?? "";

		const body = (await req.json()) as {
			display?: string;
			clinicalStatus?: string;
			onsetDate?: string;
		};

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<Condition>("Condition", id);
			if (existing.subject?.reference !== `Patient/${patientId}`) {
				return jsonError("Not found", 404);
			}

			const updated: Condition & { id: string } = {
				...existing,
				id,
				code: body.display ? { text: body.display } : existing.code,
				clinicalStatus: body.clinicalStatus
					? {
							coding: [
								{
									system:
										"http://terminology.hl7.org/CodeSystem/condition-clinical",
									code: body.clinicalStatus,
								},
							],
						}
					: existing.clinicalStatus,
				onsetDateTime: toFhirDate(body.onsetDate) ?? existing.onsetDateTime,
			};
			const result = await aidbox.update(updated);
			return jsonResponse(result);
		});
	});

	// DELETE /api/patients/:patientId/problems/:id
	router.delete("/api/patients/:patientId/problems/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const id = parts[5] ?? "";

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<Condition>("Condition", id);
			if (existing.subject?.reference !== `Patient/${patientId}`) {
				return jsonError("Not found", 404);
			}
			await aidbox.delete("Condition", id);
			return jsonResponse({ ok: true });
		});
	});

	// ==================== MEDICATIONS (MedicationStatement) ====================

	// GET /api/patients/:patientId/medications
	router.get("/api/patients/:patientId/medications", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("MedicationStatement", {
				subject: `Patient/${patientId}`,
				_sort: "-effective",
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter(
						(r): r is MedicationStatement =>
							r?.resourceType === "MedicationStatement",
					) ?? [];
			return jsonResponse(items);
		});
	});

	// POST /api/patients/:patientId/medications
	router.post("/api/patients/:patientId/medications", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";
		const body = (await req.json()) as {
			display: string;
			dosage?: string;
			status?: string;
			startDate?: string;
		};

		if (!body.display) return jsonError("Medication name is required");

		return withAidboxUser(session.username, async () => {
			const med: MedicationStatement = {
				resourceType: "MedicationStatement",
				subject: { reference: `Patient/${patientId}` },
				status: (body.status as MedicationStatement["status"]) || "active",
				medicationCodeableConcept: { text: body.display },
				dosage: body.dosage ? [{ text: body.dosage }] : undefined,
				effectiveDateTime: toFhirDate(body.startDate),
				dateAsserted: new Date().toISOString().split("T")[0],
			};
			const result = await aidbox.create(med);
			return jsonResponse(result, 201);
		});
	});

	// PUT /api/patients/:patientId/medications/:id
	router.put("/api/patients/:patientId/medications/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const id = parts[5] ?? "";

		const body = (await req.json()) as {
			display?: string;
			dosage?: string;
			status?: string;
			startDate?: string;
		};

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<MedicationStatement>(
				"MedicationStatement",
				id,
			);
			if (existing.subject?.reference !== `Patient/${patientId}`) {
				return jsonError("Not found", 404);
			}

			const updated: MedicationStatement & { id: string } = {
				...existing,
				id,
				medicationCodeableConcept: body.display
					? { text: body.display }
					: existing.medicationCodeableConcept,
				status:
					(body.status as MedicationStatement["status"]) ?? existing.status,
				dosage:
					body.dosage !== undefined ? [{ text: body.dosage }] : existing.dosage,
				effectiveDateTime:
					toFhirDate(body.startDate) ?? existing.effectiveDateTime,
			};
			const result = await aidbox.update(updated);
			return jsonResponse(result);
		});
	});

	// DELETE /api/patients/:patientId/medications/:id
	router.delete("/api/patients/:patientId/medications/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const id = parts[5] ?? "";

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<MedicationStatement>(
				"MedicationStatement",
				id,
			);
			if (existing.subject?.reference !== `Patient/${patientId}`) {
				return jsonError("Not found", 404);
			}
			await aidbox.delete("MedicationStatement", id);
			return jsonResponse({ ok: true });
		});
	});

	// ==================== ALLERGIES (AllergyIntolerance) ====================

	// GET /api/patients/:patientId/allergies
	router.get("/api/patients/:patientId/allergies", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("AllergyIntolerance", {
				patient: `Patient/${patientId}`,
				_sort: "-date",
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter(
						(r): r is AllergyIntolerance =>
							r?.resourceType === "AllergyIntolerance",
					) ?? [];
			return jsonResponse(items);
		});
	});

	// POST /api/patients/:patientId/allergies
	router.post("/api/patients/:patientId/allergies", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";
		const body = (await req.json()) as {
			display: string;
			reaction?: string;
			severity?: string;
			clinicalStatus?: string;
			onsetDate?: string;
		};

		if (!body.display) return jsonError("Allergen name is required");

		return withAidboxUser(session.username, async () => {
			const allergy: AllergyIntolerance = {
				resourceType: "AllergyIntolerance",
				patient: { reference: `Patient/${patientId}` },
				code: { text: body.display },
				clinicalStatus: {
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical",
							code: body.clinicalStatus || "active",
						},
					],
				},
				reaction:
					body.reaction?.trim() || body.severity?.trim()
						? [
								{
									...(body.reaction?.trim()
										? { manifestation: [{ text: body.reaction.trim() }] }
										: {}),
									...(body.severity?.trim()
										? {
												severity: body.severity.trim() as
													| "mild"
													| "moderate"
													| "severe",
											}
										: {}),
								},
							]
						: undefined,
				onsetDateTime: toFhirDate(body.onsetDate),
				recordedDate: new Date().toISOString().split("T")[0],
			};
			const result = await aidbox.create(allergy);
			return jsonResponse(result, 201);
		});
	});

	// PUT /api/patients/:patientId/allergies/:id
	router.put("/api/patients/:patientId/allergies/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const id = parts[5] ?? "";

		const body = (await req.json()) as {
			display?: string;
			reaction?: string;
			severity?: string;
			clinicalStatus?: string;
			onsetDate?: string;
		};

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<AllergyIntolerance>(
				"AllergyIntolerance",
				id,
			);
			if (existing.patient?.reference !== `Patient/${patientId}`) {
				return jsonError("Not found", 404);
			}

			const updated: AllergyIntolerance & { id: string } = {
				...existing,
				id,
				code: body.display ? { text: body.display } : existing.code,
				clinicalStatus: body.clinicalStatus
					? {
							coding: [
								{
									system:
										"http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical",
									code: body.clinicalStatus,
								},
							],
						}
					: existing.clinicalStatus,
				reaction: (() => {
					const manifestation = body.reaction?.trim()
						? [{ text: body.reaction.trim() }]
						: (existing.reaction?.[0]?.manifestation ?? undefined);
					const severity = body.severity?.trim()
						? (body.severity.trim() as "mild" | "moderate" | "severe")
						: existing.reaction?.[0]?.severity;
					if (!manifestation?.length && !severity) return existing.reaction;
					return [
						{
							...(manifestation?.length ? { manifestation } : {}),
							...(severity ? { severity } : {}),
						},
					];
				})(),
				onsetDateTime: toFhirDate(body.onsetDate) ?? existing.onsetDateTime,
			};
			const result = await aidbox.update(updated);
			return jsonResponse(result);
		});
	});

	// DELETE /api/patients/:patientId/allergies/:id
	router.delete("/api/patients/:patientId/allergies/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const id = parts[5] ?? "";

		return withAidboxUser(session.username, async () => {
			const existing = await aidbox.get<AllergyIntolerance>(
				"AllergyIntolerance",
				id,
			);
			if (existing.patient?.reference !== `Patient/${patientId}`) {
				return jsonError("Not found", 404);
			}
			await aidbox.delete("AllergyIntolerance", id);
			return jsonResponse({ ok: true });
		});
	});

	// ==================== SOCIAL HISTORY (Observation) ====================

	router.get("/api/patients/:patientId/social-history", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Observation", {
				subject: `Patient/${patientId}`,
				category: "social-history",
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter((r): r is Observation => r?.resourceType === "Observation") ??
				[];
			return jsonResponse(items);
		});
	});

	// ==================== SURGICAL HISTORY (Procedure) ====================

	router.get("/api/patients/:patientId/surgical-history", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Procedure", {
				subject: `Patient/${patientId}`,
				_sort: "-date",
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter((r): r is Procedure => r?.resourceType === "Procedure") ?? [];
			return jsonResponse(items);
		});
	});

	// ==================== HOSPITALIZATIONS (Encounter) ====================

	router.get("/api/patients/:patientId/hospitalizations", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Encounter", {
				subject: `Patient/${patientId}`,
				_sort: "-date",
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter((r): r is Encounter => r?.resourceType === "Encounter") ?? [];
			return jsonResponse(items);
		});
	});

	// ==================== DEVICES ====================

	router.get("/api/patients/:patientId/devices", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Device", {
				patient: `Patient/${patientId}`,
				_count: 100,
			});
			const items = bundle.entry?.map((e) => e.resource).filter(Boolean) ?? [];
			return jsonResponse(items);
		});
	});

	// ==================== FAMILY HISTORY ====================

	router.get("/api/patients/:patientId/family-history", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("FamilyMemberHistory", {
				patient: `Patient/${patientId}`,
				_count: 100,
			});
			const items =
				bundle.entry
					?.map((e) => e.resource)
					.filter(
						(r): r is FamilyMemberHistory =>
							r?.resourceType === "FamilyMemberHistory",
					) ?? [];
			return jsonResponse(items);
		});
	});
}
