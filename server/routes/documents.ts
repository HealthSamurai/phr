/**
 * Document API routes — upload, list, download, status
 */

import { aidbox, withAidboxUser } from "../aidbox";
import { processDocument } from "../document-processor";
import { jsonError, jsonResponse } from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";
import { getFilePath, saveFile } from "../storage";

function getExtValue(
	extensions:
		| Array<{ url: string; valueCode?: string; valueString?: string }>
		| undefined,
	url: string,
): string | undefined {
	return (
		extensions?.find((e) => e.url === url)?.valueCode ??
		extensions?.find((e) => e.url === url)?.valueString
	);
}

export function registerDocumentRoutes(router: Router) {
	// GET /api/patients/:patientId/documents — list documents
	router.get("/api/patients/:patientId/documents", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("DocumentReference", {
				subject: `Patient/${patientId}`,
				_sort: "-date",
				_count: 100,
			});

			const docs = (bundle.entry ?? [])
				.map((e) => e.resource)
				.filter(Boolean)
				.map((doc: Record<string, unknown>) => {
					const ext = doc.extension as
						| Array<{
								url: string;
								valueCode?: string;
								valueString?: string;
						  }>
						| undefined;
					return {
						id: doc.id,
						date: doc.date,
						status: getExtValue(ext, "urn:oid:phr:doc-status") ?? "pending",
						summary: getExtValue(ext, "urn:oid:phr:doc-summary"),
						name:
							getExtValue(ext, "urn:oid:phr:doc-name") ??
							(doc.content as Array<{ attachment?: { title?: string } }>)?.[0]
								?.attachment?.title ??
							"Unnamed",
						contentType:
							(
								doc.content as Array<{ attachment?: { contentType?: string } }>
							)?.[0]?.attachment?.contentType ?? "application/octet-stream",
					};
				});

			return jsonResponse(docs);
		});
	});

	// POST /api/patients/:patientId/documents — upload document
	router.post("/api/patients/:patientId/documents", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";

		const formData = await req.formData();
		const file = formData.get("file") as File | null;
		const docName = (formData.get("name") as string) || file?.name || "Unnamed";

		if (!file) return jsonError("No file provided");

		return withAidboxUser(session.username, async () => {
			// Create DocumentReference first to get an ID
			const docRef: Record<string, unknown> = {
				resourceType: "DocumentReference",
				status: "current",
				subject: { reference: `Patient/${patientId}` },
				date: new Date().toISOString(),
				content: [
					{
						attachment: {
							contentType: file.type || "application/octet-stream",
							title: file.name,
						},
					},
				],
				extension: [
					{
						url: "urn:oid:phr:doc-status",
						valueCode: "pending",
					},
					{
						url: "urn:oid:phr:doc-name",
						valueString: docName,
					},
				],
			};

			const saved = await aidbox.create(docRef);
			const docId = saved.id ?? "";

			// Save file to disk
			const buffer = await file.arrayBuffer();
			await saveFile(patientId, docId, "original", buffer);

			// Process in background (don't await)
			processDocument(patientId, docId, session.username).catch((err) =>
				console.error("[Documents] Background processing failed:", err),
			);

			return jsonResponse(
				{
					id: docId,
					name: docName,
					status: "pending",
				},
				201,
			);
		});
	});

	// GET /api/patients/:patientId/documents/:docId/download — download original
	router.get(
		"/api/patients/:patientId/documents/:docId/download",
		async (req) => {
			const session = await getSession(req);
			if (!session) return jsonError("Unauthorized", 401);

			const parts = new URL(req.url).pathname.split("/");
			const patientId = parts[3] ?? "";
			const docId = parts[5] ?? "";

			return withAidboxUser(session.username, async () => {
				const doc = await aidbox.get<Record<string, unknown>>(
					"DocumentReference",
					docId,
				);
				if (
					(doc.subject as { reference?: string })?.reference !==
					`Patient/${patientId}`
				) {
					return jsonError("Not found", 404);
				}

				const filePath = getFilePath(patientId, docId, "original");
				const file = Bun.file(filePath);
				if (!(await file.exists())) {
					return jsonError("File not found", 404);
				}

				const title =
					(doc.content as Array<{ attachment?: { title?: string } }>)?.[0]
						?.attachment?.title ?? "document";
				const contentType =
					(
						doc.content as Array<{
							attachment?: { contentType?: string };
						}>
					)?.[0]?.attachment?.contentType ?? "application/octet-stream";

				return new Response(file, {
					headers: {
						"Content-Type": contentType,
						"Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(title)}`,
					},
				});
			});
		},
	);

	// GET /api/patients/:patientId/documents/:docId/status — get processing status
	router.get(
		"/api/patients/:patientId/documents/:docId/status",
		async (req) => {
			const session = await getSession(req);
			if (!session) return jsonError("Unauthorized", 401);

			const parts = new URL(req.url).pathname.split("/");
			const docId = parts[5] ?? "";

			return withAidboxUser(session.username, async () => {
				const doc = await aidbox.get<Record<string, unknown>>(
					"DocumentReference",
					docId,
				);
				const ext = doc.extension as
					| Array<{
							url: string;
							valueCode?: string;
							valueString?: string;
					  }>
					| undefined;

				return jsonResponse({
					status: getExtValue(ext, "urn:oid:phr:doc-status") ?? "pending",
					summary: getExtValue(ext, "urn:oid:phr:doc-summary"),
					error: getExtValue(ext, "urn:oid:phr:doc-error"),
				});
			});
		},
	);

	// DELETE /api/patients/:patientId/documents/:docId — delete document
	router.delete("/api/patients/:patientId/documents/:docId", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		const parts = new URL(req.url).pathname.split("/");
		const patientId = parts[3] ?? "";
		const docId = parts[5] ?? "";

		return withAidboxUser(session.username, async () => {
			const doc = await aidbox.get<Record<string, unknown>>(
				"DocumentReference",
				docId,
			);
			if (
				(doc.subject as { reference?: string })?.reference !==
				`Patient/${patientId}`
			) {
				return jsonError("Not found", 404);
			}
			await aidbox.delete("DocumentReference", docId);
			return jsonResponse({ ok: true });
		});
	});
}
