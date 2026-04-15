/**
 * Practitioner-facing API routes — assigned patients
 */

import type { Patient } from "../../src/fhir-types/hl7-fhir-r4-core/Patient";
import type { PhrUser } from "../../src/fhir-types/phr-custom/PhrUser";
import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError, jsonResponse } from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";
import { UserRole } from "../types";

export function registerPractitionerRoutes(router: Router) {
	// GET /api/practitioner/patients — list assigned patients for current practitioner
	router.get("/api/practitioner/patients", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);
		if (!session.roles.includes(UserRole.PRACTITIONER)) {
			return jsonError("Practitioner role required", 403);
		}

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", session.id);

			// Get patient links with "physician" relationship
			const links = (user.extension ?? [])
				.filter((ext) => ext.url === "urn:oid:phr:patient-link")
				.filter((ext) => {
					const rel = (ext.extension ?? []).find(
						(e) => e.url === "relationship",
					);
					return rel?.valueCode === "physician";
				})
				.map((ext) => {
					const ref = (ext.extension ?? []).find((e) => e.url === "resource")
						?.valueReference?.reference;
					return ref?.replace("Patient/", "") ?? "";
				})
				.filter(Boolean);

			const patients: Patient[] = [];
			for (const patientId of links) {
				try {
					const patient = await aidbox.get<Patient>("Patient", patientId);
					patients.push(patient);
				} catch {
					// Patient may have been deleted
				}
			}

			return jsonResponse(patients);
		});
	});

	// GET /api/practitioner/info — get current practitioner's Practitioner resource
	router.get("/api/practitioner/info", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", session.id);
			const practLink = (user.extension ?? []).find(
				(ext) => ext.url === "urn:oid:phr:practitioner-link",
			);
			const ref = (
				practLink as
					| {
							valueReference?: { reference?: string };
					  }
					| undefined
			)?.valueReference?.reference;

			if (!ref) return jsonResponse(null);

			const practId = ref.replace("Practitioner/", "");
			const practitioner = await aidbox.get<Record<string, unknown>>(
				"Practitioner",
				practId,
			);
			return jsonResponse(practitioner);
		});
	});
}
