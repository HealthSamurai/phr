/**
 * AI Copilot — chat with patient context via OpenAI streaming
 */

import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError } from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

interface HealthRecord {
	problems: Array<{ display: string; status: string; onset?: string }>;
	medications: Array<{ display: string; dosage?: string; status: string }>;
	allergies: Array<{
		display: string;
		reaction?: string;
		severity?: string;
	}>;
	documents: Array<{ name: string; date?: string; summary?: string }>;
}

async function loadPatientContext(
	patientId: string,
): Promise<{ name: string; demographics: string; healthRecord: HealthRecord }> {
	const patient = await aidbox.get<Record<string, unknown>>(
		"Patient",
		patientId,
	);
	const pName = (
		patient.name as Array<{ given?: string[]; family?: string }>
	)?.[0];
	const name =
		`${pName?.given?.join(" ") ?? ""} ${pName?.family ?? ""}`.trim() ||
		"Unknown";
	const demographics = [
		patient.gender && `Gender: ${patient.gender}`,
		patient.birthDate && `DOB: ${patient.birthDate}`,
		(patient.telecom as Array<{ system?: string; value?: string }>)?.find(
			(t) => t.system === "phone",
		)?.value &&
			`Phone: ${(patient.telecom as Array<{ system?: string; value?: string }>).find((t) => t.system === "phone")?.value}`,
	]
		.filter(Boolean)
		.join(", ");

	// Load health records
	const [condBundle, medBundle, allergyBundle, docBundle] = await Promise.all([
		aidbox.search("Condition", {
			subject: `Patient/${patientId}`,
			_count: 50,
		}),
		aidbox.search("MedicationStatement", {
			subject: `Patient/${patientId}`,
			_count: 50,
		}),
		aidbox.search("AllergyIntolerance", {
			patient: `Patient/${patientId}`,
			_count: 50,
		}),
		aidbox.search("DocumentReference", {
			subject: `Patient/${patientId}`,
			_sort: "-date",
			_count: 20,
		}),
	]);

	const problems = (condBundle.entry ?? []).map((e) => {
		const r = e.resource as Record<string, unknown>;
		return {
			display:
				((r.code as Record<string, unknown>)?.text as string) ?? "Unknown",
			status:
				(
					(r.clinicalStatus as Record<string, unknown>)?.coding as Array<
						Record<string, string>
					>
				)?.[0]?.code ?? "unknown",
			onset: r.onsetDateTime as string | undefined,
		};
	});

	const medications = (medBundle.entry ?? []).map((e) => {
		const r = e.resource as Record<string, unknown>;
		return {
			display:
				((r.medicationCodeableConcept as Record<string, unknown>)
					?.text as string) ?? "Unknown",
			dosage: (r.dosage as Array<{ text?: string }>)?.[0]?.text,
			status: (r.status as string) ?? "unknown",
		};
	});

	const allergies = (allergyBundle.entry ?? []).map((e) => {
		const r = e.resource as Record<string, unknown>;
		return {
			display:
				((r.code as Record<string, unknown>)?.text as string) ?? "Unknown",
			reaction: (
				(r.reaction as Array<Record<string, unknown>>)?.[0]
					?.manifestation as Array<{ text?: string }>
			)?.[0]?.text,
			severity: (r.reaction as Array<{ severity?: string }>)?.[0]?.severity,
		};
	});

	const documents = (docBundle.entry ?? []).map((e) => {
		const r = e.resource as Record<string, unknown>;
		const ext = r.extension as
			| Array<{ url: string; valueString?: string; valueCode?: string }>
			| undefined;
		const docName =
			ext?.find((x) => x.url === "urn:oid:phr:doc-name")?.valueString ??
			(r.content as Array<{ attachment?: { title?: string } }>)?.[0]?.attachment
				?.title ??
			"Unnamed";
		const summary = ext?.find(
			(x) => x.url === "urn:oid:phr:doc-summary",
		)?.valueString;
		return {
			name: docName,
			date: r.date as string | undefined,
			summary,
		};
	});

	return {
		name,
		demographics,
		healthRecord: { problems, medications, allergies, documents },
	};
}

function buildSystemPrompt(
	patientName: string,
	demographics: string,
	hr: HealthRecord,
): string {
	const lines = [
		"You are a medical AI assistant helping with patient care. You have access to the following patient information:",
		"",
		`**Patient**: ${patientName}`,
		demographics && `**Demographics**: ${demographics}`,
		"",
	];

	if (hr.problems.length > 0) {
		lines.push("**Active Problems/Conditions:**");
		for (const p of hr.problems) {
			lines.push(
				`- ${p.display} (${p.status}${p.onset ? `, onset: ${p.onset}` : ""})`,
			);
		}
		lines.push("");
	}

	if (hr.medications.length > 0) {
		lines.push("**Current Medications:**");
		for (const m of hr.medications) {
			lines.push(
				`- ${m.display}${m.dosage ? ` — ${m.dosage}` : ""} (${m.status})`,
			);
		}
		lines.push("");
	}

	if (hr.allergies.length > 0) {
		lines.push("**Allergies:**");
		for (const a of hr.allergies) {
			lines.push(
				`- ${a.display}${a.reaction ? ` — reaction: ${a.reaction}` : ""}${a.severity ? ` (${a.severity})` : ""}`,
			);
		}
		lines.push("");
	}

	if (hr.documents.length > 0) {
		lines.push("**Medical Documents:**");
		for (const d of hr.documents) {
			lines.push(`- ${d.name}${d.date ? ` (${d.date})` : ""}`);
			if (d.summary) {
				lines.push(`  Summary: ${d.summary}`);
			}
		}
		lines.push("");
	}

	lines.push(
		"You have access to all the patient information above including document summaries. Use this information to answer questions about the patient's health. Provide helpful, accurate medical information. Always recommend consulting a healthcare provider for medical decisions. Be concise but thorough.",
	);

	return lines.filter((l) => l !== undefined).join("\n");
}

export function registerCopilotRoutes(router: Router) {
	// POST /api/patients/:patientId/copilot/chat — streaming chat
	router.post("/api/patients/:patientId/copilot/chat", async (req) => {
		const session = await getSession(req);
		if (!session) return jsonError("Unauthorized", 401);

		if (!OPENAI_API_KEY) {
			return jsonError("OpenAI API key not configured", 500);
		}

		const patientId = new URL(req.url).pathname.split("/")[3] ?? "";
		const body = (await req.json()) as {
			messages: Array<{ role: string; content: string }>;
		};

		if (!body.messages?.length) {
			return jsonError("Messages required");
		}

		return withAidboxUser(session.username, async () => {
			// Load patient context
			const { name, demographics, healthRecord } =
				await loadPatientContext(patientId);
			const systemPrompt = buildSystemPrompt(name, demographics, healthRecord);

			// Build messages for OpenAI
			const messages = [
				{ role: "system", content: systemPrompt },
				...body.messages.map((m) => ({
					role: m.role as "user" | "assistant",
					content: m.content,
				})),
			];

			// Stream response via SSE
			const openaiRes = await fetch(
				"https://api.openai.com/v1/chat/completions",
				{
					method: "POST",
					headers: {
						Authorization: `Bearer ${OPENAI_API_KEY}`,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						model: "gpt-4o",
						messages,
						stream: true,
						max_tokens: 1000,
						temperature: 0.7,
					}),
				},
			);

			if (!openaiRes.ok || !openaiRes.body) {
				const errText = await openaiRes.text();
				console.error("[Copilot] OpenAI error:", errText);
				return jsonError("AI service error", 502);
			}

			// Transform OpenAI SSE stream to our SSE format
			const reader = openaiRes.body.getReader();
			const decoder = new TextDecoder();
			let buffer = "";

			const stream = new ReadableStream({
				async start(controller) {
					const encoder = new TextEncoder();

					function send(event: string, data: string) {
						controller.enqueue(
							encoder.encode(`event: ${event}\ndata: ${data}\n\n`),
						);
					}

					try {
						while (true) {
							const { done, value } = await reader.read();
							if (done) break;

							buffer += decoder.decode(value, { stream: true });
							const lines = buffer.split("\n");
							buffer = lines.pop() ?? "";

							for (const line of lines) {
								if (!line.startsWith("data: ")) continue;
								const data = line.slice(6);
								if (data === "[DONE]") {
									send("done", "{}");
									continue;
								}
								try {
									const parsed = JSON.parse(data) as {
										choices: Array<{
											delta: { content?: string };
										}>;
									};
									const content = parsed.choices[0]?.delta?.content;
									if (content) {
										send("message", JSON.stringify({ content }));
									}
								} catch {
									// Skip malformed chunks
								}
							}
						}
					} catch (err) {
						send(
							"error",
							JSON.stringify({
								error: err instanceof Error ? err.message : "Stream error",
							}),
						);
					} finally {
						controller.close();
					}
				},
			});

			return new Response(stream, {
				headers: {
					"Content-Type": "text/event-stream",
					"Cache-Control": "no-cache",
					Connection: "keep-alive",
				},
			});
		});
	});
}
