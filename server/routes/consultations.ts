/**
 * Consultation API routes — threads (CommunicationRequest) + messages (Communication)
 */

import type { PhrUser } from "../../src/fhir-types/phr-custom/PhrUser";
import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError, jsonResponse } from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";
import { UserRole } from "../types";

function getExtValue(
	extensions: Array<{ url: string; valueDateTime?: string }> | undefined,
	url: string,
): string | undefined {
	return extensions?.find((e) => e.url === url)?.valueDateTime;
}

export function registerConsultationRoutes(router: Router) {
	// GET /api/patients/:patientId/consultations — list threads
	router.get("/api/patients/:patientId/consultations", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("CommunicationRequest", {
				subject: `Patient/${patientId}`,
				_sort: "-authored",
				_count: 50,
			});

			const threads = (bundle.entry ?? [])
				.map((e) => e.resource as Record<string, unknown>)
				.filter(Boolean)
				.map((cr) => {
					const ext = cr.extension as
						| Array<{ url: string; valueDateTime?: string }>
						| undefined;
					const reasonCode = cr.reasonCode as
						| Array<{ text?: string }>
						| undefined;
					return {
						id: cr.id as string,
						subject: reasonCode?.[0]?.text ?? "No subject",
						status: cr.status as string,
						authoredOn: cr.authoredOn as string,
						lastMessageAt: getExtValue(ext, "urn:oid:phr:last-message-at"),
					};
				});

			return jsonResponse(threads);
		});
	});

	// POST /api/patients/:patientId/consultations — create thread
	router.post("/api/patients/:patientId/consultations", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";
		const body = (await req.json()) as { subject: string };

		if (!body.subject) return jsonError("Subject is required");

		return withAidboxUser(session.username, async () => {
			const now = new Date().toISOString();
			const cr: Record<string, unknown> = {
				resourceType: "CommunicationRequest",
				status: "active",
				subject: { reference: `Patient/${patientId}` },
				requester: { reference: `Patient/${patientId}` },
				authoredOn: now,
				reasonCode: [{ text: body.subject }],
				extension: [{ url: "urn:oid:phr:last-message-at", valueDateTime: now }],
			};

			const saved = await aidbox.create(cr);
			return jsonResponse(saved, 201);
		});
	});

	// GET /api/patients/:patientId/consultations/:id/messages — list messages
	router.get(
		"/api/patients/:patientId/consultations/:id/messages",
		async (req) => {
			const session = await getSession(req);
			if (!session) return jsonError("Unauthorized", 401);

			const parts = new URL(req.url).pathname.split("/");
			const consultationId = parts[5] ?? "";

			return withAidboxUser(session.username, async () => {
				const bundle = await aidbox.search("Communication", {
					"based-on": `CommunicationRequest/${consultationId}`,
					_sort: "sent",
					_count: 200,
				});

				const messages = (bundle.entry ?? [])
					.map((e) => e.resource as Record<string, unknown>)
					.filter(Boolean)
					.map((msg) => {
						const payload = msg.payload as
							| Array<{ contentString?: string }>
							| undefined;
						const category = msg.category as
							| Array<{
									coding?: Array<{ code?: string }>;
							  }>
							| undefined;
						return {
							id: msg.id as string,
							content: payload?.[0]?.contentString ?? "",
							senderType: category?.[0]?.coding?.[0]?.code ?? "patient",
							sent: msg.sent as string,
						};
					});

				return jsonResponse(messages);
			});
		},
	);

	// POST /api/patients/:patientId/consultations/:id/messages — send message
	router.post(
		"/api/patients/:patientId/consultations/:id/messages",
		async (req) => {
			const session = await getSession(req);
			if (!session) return jsonError("Unauthorized", 401);

			const parts = new URL(req.url).pathname.split("/");
			const patientId = parts[3] ?? "";
			const consultationId = parts[5] ?? "";

			const body = (await req.json()) as { content: string };
			if (!body.content?.trim())
				return jsonError("Message content is required");

			// Derive sender type from user role (never trust client)
			const senderType = session.roles.includes("practitioner" as UserRole)
				? "practitioner"
				: "patient";

			return withAidboxUser(session.username, async () => {
				const now = new Date().toISOString();

				const msg: Record<string, unknown> = {
					resourceType: "Communication",
					status: "completed",
					basedOn: [
						{
							reference: `CommunicationRequest/${consultationId}`,
						},
					],
					subject: { reference: `Patient/${patientId}` },
					sent: now,
					payload: [{ contentString: body.content.trim() }],
					category: [
						{
							coding: [
								{
									system: "urn:oid:phr:sender-type",
									code: senderType,
								},
							],
						},
					],
				};

				const saved = await aidbox.create(msg);

				// Update last-message-at on the thread
				try {
					const cr = await aidbox.get<Record<string, unknown>>(
						"CommunicationRequest",
						consultationId,
					);
					const extensions = (
						(cr.extension as Array<Record<string, unknown>>) ?? []
					).filter((e) => (e.url as string) !== "urn:oid:phr:last-message-at");
					extensions.push({
						url: "urn:oid:phr:last-message-at",
						valueDateTime: now,
					});
					await aidbox.update({
						...cr,
						id: consultationId,
						extension: extensions,
					} as Record<string, unknown> & { id: string });
				} catch {
					// Non-critical
				}

				return jsonResponse(saved, 201);
			});
		},
	);

	// GET /api/practitioner/consultations — all consultations across assigned patients
	router.get("/api/practitioner/consultations", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);
		if (!session.roles.includes(UserRole.PRACTITIONER)) {
			return jsonError("Practitioner role required", 403);
		}

		return withAidboxUser(session.username, async () => {
			// Get assigned patient IDs
			const user = await aidbox.get<PhrUser>("PhrUser", session.id);
			const patientIds = (user.extension ?? [])
				.filter((ext) => ext.url === "urn:oid:phr:patient-link")
				.filter((ext) =>
					(ext.extension ?? []).some(
						(e) => e.url === "relationship" && e.valueCode === "physician",
					),
				)
				.map((ext) => {
					const ref = (ext.extension ?? []).find((e) => e.url === "resource")
						?.valueReference?.reference;
					return ref?.replace("Patient/", "") ?? "";
				})
				.filter(Boolean);

			if (patientIds.length === 0) {
				return jsonResponse([]);
			}

			// Fetch consultations for all assigned patients
			const allThreads: Array<Record<string, unknown>> = [];
			for (const pid of patientIds) {
				const bundle = await aidbox.search("CommunicationRequest", {
					subject: `Patient/${pid}`,
					_sort: "-authored",
					_count: 50,
				});
				for (const entry of bundle.entry ?? []) {
					const cr = entry.resource as Record<string, unknown>;
					if (!cr) continue;

					const ext = cr.extension as
						| Array<{ url: string; valueDateTime?: string }>
						| undefined;
					const reasonCode = cr.reasonCode as
						| Array<{ text?: string }>
						| undefined;
					// Fetch patient name
					let patientName = "Unknown";
					try {
						const patient = await aidbox.get<Record<string, unknown>>(
							"Patient",
							pid,
						);
						const name = (
							patient.name as Array<{
								given?: string[];
								family?: string;
							}>
						)?.[0];
						patientName =
							`${name?.given?.join(" ") ?? ""} ${name?.family ?? ""}`.trim() ||
							"Unknown";
					} catch {
						// ignore
					}

					allThreads.push({
						id: cr.id as string,
						subject: reasonCode?.[0]?.text ?? "No subject",
						status: cr.status as string,
						authoredOn: cr.authoredOn as string,
						lastMessageAt: getExtValue(ext, "urn:oid:phr:last-message-at"),
						patientId: pid,
						patientName,
					});
				}
			}

			// Sort by lastMessageAt or authoredOn descending
			allThreads.sort((a, b) => {
				const aDate =
					(a.lastMessageAt as string) ?? (a.authoredOn as string) ?? "";
				const bDate =
					(b.lastMessageAt as string) ?? (b.authoredOn as string) ?? "";
				return bDate.localeCompare(aDate);
			});

			return jsonResponse(allThreads);
		});
	});
}
