/**
 * Questionnaire form API routes — intake form + medical history
 */

import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError, jsonResponse } from "../helpers";
import { addPatientIdToSessions, getSession } from "../middleware/session";
import {
	extractBasicInfoConsent,
	extractMedicalHistory,
} from "../questionnaire-extraction";
import type { Router } from "../router";

const INTAKE_QUESTIONNAIRE_URL =
	"http://forms.aidbox.io/questionnaire/basic-info---consent";
const MEDICAL_HISTORY_QUESTIONNAIRE_URL =
	"http://forms.aidbox.io/questionnaire/medical-history";

export function registerQuestionnaireRoutes(router: Router) {
	// GET /api/questionnaires/:id — fetch questionnaire definition
	router.get("/api/questionnaires/:id", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const id = new URL(req.url).pathname.split("/").pop() ?? "";

		return withAidboxUser(session.username, async () => {
			const q = await aidbox.get<Record<string, unknown>>("Questionnaire", id);
			return jsonResponse(q);
		});
	});

	// POST /api/patients/:patientId/intake-form — submit intake form
	router.post("/api/patients/:patientId/intake-form", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const body = await req.json();
			const isNewPatient = patientId === "new";

			const relationshipType =
				(body as Record<string, unknown>)._relationshipType || "self";
			const isPrimary = (body as Record<string, unknown>)._isPrimary ?? false;

			// Strip internal fields
			const {
				_relationshipType: _rt,
				_isPrimary: _ip,
				subject: _subject,
				...qrBody
			} = body as Record<string, unknown>;

			let actualPatientId = patientId;
			if (isNewPatient) {
				actualPatientId = crypto.randomUUID();
			}

			// Build QuestionnaireResponse
			const questionnaireResponse: Record<string, unknown> = {
				...qrBody,
				resourceType: "QuestionnaireResponse",
				questionnaire: INTAKE_QUESTIONNAIRE_URL,
				status: "completed",
				authored: new Date().toISOString(),
			};

			if (!isNewPatient) {
				questionnaireResponse.subject = {
					reference: `Patient/${actualPatientId}`,
				};
			}

			// Save QR
			const saved = await aidbox.create(questionnaireResponse);
			const savedQrId = saved.id;

			// Extract FHIR resources
			const { bundle, errors } = extractBasicInfoConsent(
				questionnaireResponse,
				actualPatientId,
				isNewPatient ? savedQrId : undefined,
			);

			if (errors.length > 0) {
				console.warn("[IntakeForm] Extraction warnings:", errors);
			}

			if (bundle.entry && bundle.entry.length > 0) {
				try {
					await aidbox.transaction(bundle);
					console.log(
						`[IntakeForm] Extracted ${bundle.entry.length} resource(s) for patient ${actualPatientId}`,
					);
				} catch (txErr: unknown) {
					console.error(
						"[IntakeForm] Transaction failed:",
						txErr instanceof Error ? txErr.message : String(txErr),
					);
					return jsonError(
						"Intake form saved but resource extraction failed",
						500,
					);
				}
			}

			// For new patients, link to user
			if (isNewPatient) {
				const user = await aidbox.get<Record<string, unknown>>(
					"PhrUser",
					session.id,
				);
				const extensions = [
					...((user.extension as Array<Record<string, unknown>>) ?? []),
					{
						url: "urn:oid:phr:patient-link",
						extension: [
							{
								url: "resource",
								valueReference: {
									reference: `Patient/${actualPatientId}`,
								},
							},
							{ url: "isPrimary", valueBoolean: isPrimary },
							{
								url: "relationship",
								valueCode: relationshipType,
							},
						],
					},
				];
				await aidbox.update({
					...user,
					id: session.id,
					extension: extensions,
				} as Record<string, unknown> & { id: string });

				// Update active sessions so patient access works immediately
				await addPatientIdToSessions(session.id, actualPatientId);
			}

			return jsonResponse({ ...saved, patientId: actualPatientId }, 201);
		});
	});

	// POST /api/patients/:patientId/medical-history — submit medical history
	router.post("/api/patients/:patientId/medical-history", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const body = await req.json();

			const questionnaireResponse: Record<string, unknown> = {
				...(body as Record<string, unknown>),
				resourceType: "QuestionnaireResponse",
				questionnaire: MEDICAL_HISTORY_QUESTIONNAIRE_URL,
				status: "completed",
				authored: new Date().toISOString(),
				subject: { reference: `Patient/${patientId}` },
			};

			const saved = await aidbox.create(questionnaireResponse);

			const { bundle, errors } = extractMedicalHistory(
				questionnaireResponse,
				patientId,
			);

			if (errors.length > 0) {
				console.warn("[MedicalHistory] Extraction warnings:", errors);
			}

			if (bundle.entry && bundle.entry.length > 0) {
				try {
					await aidbox.transaction(bundle);
					console.log(
						`[MedicalHistory] Extracted ${bundle.entry.length} resource(s) for patient ${patientId}`,
					);
				} catch (txErr: unknown) {
					console.error(
						"[MedicalHistory] Transaction failed:",
						txErr instanceof Error ? txErr.message : String(txErr),
					);
					return jsonError(
						"Medical history saved but resource extraction failed",
						500,
					);
				}
			}

			return jsonResponse(saved, 201);
		});
	});
}
