/**
 * API route registration.
 */

import type { Router } from "../router";
import { registerAdminRoutes } from "./admin";
import { registerConsultationRoutes } from "./consultations";
import { registerCopilotRoutes } from "./copilot";
import { registerDocumentRoutes } from "./documents";
import { registerHealthRecordRoutes } from "./health-record";
import { registerPatientRoutes } from "./patients";
import { registerPractitionerRoutes } from "./practitioner";
import { registerQuestionnaireRoutes } from "./questionnaire";
import { registerSummaryRoutes } from "./summary";

export function registerApiRoutes(router: Router) {
	// API health check
	router.get("/api/health", async () => {
		return new Response(
			JSON.stringify({
				status: "ok",
				timestamp: new Date().toISOString(),
			}),
			{
				headers: { "Content-Type": "application/json" },
			},
		);
	});

	registerAdminRoutes(router);
	registerPractitionerRoutes(router);
	registerQuestionnaireRoutes(router);
	registerCopilotRoutes(router);
	registerConsultationRoutes(router);
	registerDocumentRoutes(router);
	registerSummaryRoutes(router);
	registerPatientRoutes(router);
	registerHealthRecordRoutes(router);
}
