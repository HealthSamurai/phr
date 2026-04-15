/**
 * Patient Summary API — Composition resource with LOINC-coded sections
 */

import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError, jsonResponse } from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";

const SUMMARY_TYPE_CODE = "60591-5";
const SUMMARY_TYPE_SYSTEM = "http://loinc.org";

const SECTIONS = [
	{ code: "11450-4", display: "Active Problems" },
	{ code: "10160-0", display: "Medications" },
	{ code: "48765-2", display: "Allergies" },
	{ code: "11348-0", display: "Past Medical History" },
	{ code: "29762-2", display: "Social History" },
	{ code: "10157-6", display: "Family History" },
] as const;

const TODO_TEXT = "TODO: Review patient data and add clinical summary.";

function wrapTextInDiv(text: string): string {
	const escaped = text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;");
	return `<div xmlns="http://www.w3.org/1999/xhtml">${escaped}</div>`;
}

function extractTextFromDiv(div: string): string {
	return div
		.replace(/<div[^>]*>/, "")
		.replace(/<\/div>$/, "")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">");
}

function buildEmptyComposition(patientId: string): Record<string, unknown> {
	return {
		resourceType: "Composition",
		status: "preliminary",
		type: {
			coding: [
				{
					system: SUMMARY_TYPE_SYSTEM,
					code: SUMMARY_TYPE_CODE,
					display: "Patient summary Document",
				},
			],
		},
		subject: { reference: `Patient/${patientId}` },
		date: new Date().toISOString(),
		author: [{ display: "System" }],
		title: "Patient Summary",
		section: SECTIONS.map((s) => ({
			title: s.display,
			code: {
				coding: [
					{
						system: SUMMARY_TYPE_SYSTEM,
						code: s.code,
						display: s.display,
					},
				],
			},
			text: {
				status: "generated",
				div: wrapTextInDiv(TODO_TEXT),
			},
		})),
	};
}

export function registerSummaryRoutes(router: Router) {
	// GET /api/patients/:patientId/summary — get or null
	router.get("/api/patients/:patientId/summary", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Composition", {
				subject: `Patient/${patientId}`,
				type: `${SUMMARY_TYPE_SYSTEM}|${SUMMARY_TYPE_CODE}`,
				_sort: "-date",
				_count: 1,
			});

			const composition = bundle.entry?.[0]?.resource;
			if (!composition) {
				return jsonResponse({ summary: null });
			}

			// Extract sections as simple objects
			const sections = (
				(composition as Record<string, unknown>).section as Array<{
					title?: string;
					code?: {
						coding?: Array<{ code?: string; display?: string }>;
					};
					text?: { div?: string; status?: string };
					entry?: Array<{ reference?: string }>;
				}>
			)?.map((s) => ({
				code: s.code?.coding?.[0]?.code ?? "",
				title: s.title ?? s.code?.coding?.[0]?.display ?? "",
				text: s.text?.div ? extractTextFromDiv(s.text.div) : "",
				textStatus: s.text?.status ?? "generated",
				entries: s.entry?.map((e) => e.reference).filter(Boolean) ?? [],
			}));

			return jsonResponse({
				summary: {
					id: (composition as Record<string, unknown>).id,
					status: (composition as Record<string, unknown>).status,
					date: (composition as Record<string, unknown>).date,
					sections: sections ?? [],
				},
			});
		});
	});

	// POST /api/patients/:patientId/summary — create
	router.post("/api/patients/:patientId/summary", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			// Check if one already exists
			const existing = await aidbox.search("Composition", {
				subject: `Patient/${patientId}`,
				type: `${SUMMARY_TYPE_SYSTEM}|${SUMMARY_TYPE_CODE}`,
				_count: 1,
			});

			if (existing.entry?.length) {
				return jsonResponse({ error: "Summary already exists" }, 409);
			}

			const composition = buildEmptyComposition(patientId);
			const saved = await aidbox.create(composition);
			return jsonResponse(saved, 201);
		});
	});

	// PUT /api/patients/:patientId/summary/sections/:sectionCode — update section text
	router.put(
		"/api/patients/:patientId/summary/sections/:sectionCode",
		async (req) => {
			const session = await getSession(req);
			if (!session) return jsonError("Unauthorized", 401);

			const parts = new URL(req.url).pathname.split("/");
			const patientId = parts[3] ?? "";
			const sectionCode = parts[6] ?? "";

			const body = (await req.json()) as { text: string };
			if (body.text === undefined) return jsonError("Text is required");

			return withAidboxUser(session.username, async () => {
				// Find the composition
				const bundle = await aidbox.search("Composition", {
					subject: `Patient/${patientId}`,
					type: `${SUMMARY_TYPE_SYSTEM}|${SUMMARY_TYPE_CODE}`,
					_sort: "-date",
					_count: 1,
				});

				const composition = bundle.entry?.[0]?.resource as
					| (Record<string, unknown> & { id: string })
					| undefined;
				if (!composition) {
					return jsonError("Summary not found", 404);
				}

				// Find and update the section
				const sections = composition.section as Array<{
					code?: {
						coding?: Array<{ code?: string }>;
					};
					text?: { div?: string; status?: string };
					[key: string]: unknown;
				}>;

				const section = sections?.find(
					(s) => s.code?.coding?.[0]?.code === sectionCode,
				);
				if (!section) {
					return jsonError("Section not found", 404);
				}

				section.text = {
					status: "additional",
					div: wrapTextInDiv(body.text),
				};

				composition.date = new Date().toISOString();

				const saved = await aidbox.update(composition);
				return jsonResponse(saved);
			});
		},
	);
}
