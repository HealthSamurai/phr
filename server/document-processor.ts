/**
 * Document processor — generates summary via OpenAI ChatGPT
 */

import { aidbox, withAidboxUser } from "./aidbox";
import { getFile } from "./storage";

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

interface DocumentReference {
	resourceType: "DocumentReference";
	id?: string;
	extension?: Array<{
		url: string;
		valueCode?: string;
		valueString?: string;
	}>;
	[key: string]: unknown;
}

function setExtension(
	doc: DocumentReference,
	url: string,
	value: { valueCode?: string; valueString?: string },
): void {
	if (!doc.extension) doc.extension = [];
	const existing = doc.extension.find((e) => e.url === url);
	if (existing) {
		Object.assign(existing, value);
	} else {
		doc.extension.push({ url, ...value });
	}
}

/**
 * Process a document: read file content, send to ChatGPT for summary.
 * Updates DocumentReference with status and summary.
 */
export async function processDocument(
	patientId: string,
	docId: string,
	username: string,
): Promise<void> {
	if (!OPENAI_API_KEY) {
		console.warn("[DocProcessor] OPENAI_API_KEY not set, skipping");
		return;
	}

	await withAidboxUser(username, async () => {
		const doc = await aidbox.get<DocumentReference>("DocumentReference", docId);

		// Update status to processing
		setExtension(doc, "urn:oid:phr:doc-status", {
			valueCode: "processing",
		});
		await aidbox.update({ ...doc, id: docId } as DocumentReference & {
			id: string;
		});

		try {
			const file = await getFile(patientId, docId, "original");
			const contentType =
				(doc.content as Array<{ attachment?: { contentType?: string } }>)?.[0]
					?.attachment?.contentType ?? "application/octet-stream";

			let summary: string;

			if (contentType === "application/pdf") {
				const buffer = await file.arrayBuffer();
				// Try text extraction first
				const text = await extractPdfText(Buffer.from(buffer));
				if (text.trim().length >= 50) {
					summary = await generateSummary(text, contentType);
				} else {
					// Scanned PDF — convert pages to images and use vision
					const images = await pdfToImages(buffer);
					const firstImage = images[0];
					if (firstImage) {
						summary = await summarizeWithVision(firstImage, "image/png");
					} else {
						summary =
							"Could not extract content from this PDF for summarization.";
					}
				}
			} else if (contentType.startsWith("image/")) {
				const buffer = await file.arrayBuffer();
				summary = await summarizeWithVision(buffer, contentType);
			} else if (
				contentType.startsWith("text/") ||
				contentType === "application/json"
			) {
				const text = await file.text();
				summary = await generateSummary(text, contentType);
			} else {
				summary = "Unsupported file type for summarization.";
			}

			// Update DocumentReference with summary
			setExtension(doc, "urn:oid:phr:doc-status", {
				valueCode: "completed",
			});
			setExtension(doc, "urn:oid:phr:doc-summary", {
				valueString: summary,
			});
			await aidbox.update({
				...doc,
				id: docId,
			} as DocumentReference & { id: string });

			console.log(`[DocProcessor] Completed processing document ${docId}`);
		} catch (err) {
			console.error("[DocProcessor] Processing failed:", err);
			setExtension(doc, "urn:oid:phr:doc-status", {
				valueCode: "failed",
			});
			setExtension(doc, "urn:oid:phr:doc-error", {
				valueString: err instanceof Error ? err.message : "Processing failed",
			});
			await aidbox.update({
				...doc,
				id: docId,
			} as DocumentReference & { id: string });
		}
	});
}

async function generateSummary(
	content: string,
	contentType: string,
): Promise<string> {
	const response = await fetch("https://api.openai.com/v1/chat/completions", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${OPENAI_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: "gpt-4o",
			messages: [
				{
					role: "system",
					content:
						"You are a medical document analyst. Provide a concise 2-paragraph summary of the medical document. First paragraph: key findings and diagnoses. Second paragraph: recommendations and follow-ups. If the content is not clearly medical, describe what the document contains.",
				},
				{
					role: "user",
					content: `Please summarize this medical document (content type: ${contentType}):\n\n${content.slice(0, 8000)}`,
				},
			],
			max_tokens: 500,
			temperature: 0.3,
		}),
	});

	if (!response.ok) {
		throw new Error(
			`OpenAI API error: ${response.status} ${await response.text()}`,
		);
	}

	const data = (await response.json()) as {
		choices: Array<{ message: { content: string } }>;
	};
	return data.choices[0]?.message.content ?? "Summary unavailable.";
}

const SYSTEM_PROMPT =
	"You are a medical document analyst. Provide a concise 2-paragraph summary of the medical document. First paragraph: key findings and diagnoses. Second paragraph: recommendations and follow-ups. If the content is not clearly medical, describe what the document contains.";

/**
 * Extract text from a PDF buffer using pdf-parse
 */
async function extractPdfText(buffer: Buffer): Promise<string> {
	try {
		const mod = await import("pdf-parse");
		const pdfParse = mod.default ?? mod;
		const result = await pdfParse(buffer);
		return result.text;
	} catch (err) {
		console.warn("[DocProcessor] PDF text extraction failed:", err);
		return "";
	}
}

/**
 * Convert PDF pages to PNG images using mupdf (WASM-based, no system deps).
 * Returns an array of ArrayBuffers (PNG), up to 3 pages.
 */
async function pdfToImages(pdfBuffer: ArrayBuffer): Promise<ArrayBuffer[]> {
	try {
		const mupdf = await import("mupdf");
		const doc = mupdf.Document.openDocument(pdfBuffer, "application/pdf");
		const pageCount = Math.min(doc.countPages(), 3);
		const images: ArrayBuffer[] = [];

		for (let i = 0; i < pageCount; i++) {
			const page = doc.loadPage(i);
			const pixmap = page.toPixmap(
				mupdf.Matrix.identity,
				mupdf.ColorSpace.DeviceRGB,
				false,
				true,
			);
			const png = pixmap.asPNG();
			images.push(png.buffer);
		}

		return images;
	} catch (err) {
		console.warn("[DocProcessor] PDF to image conversion failed:", err);
		return [];
	}
}

/**
 * Use GPT-4o vision to summarize an image or scanned PDF
 */
async function summarizeWithVision(
	buffer: ArrayBuffer,
	contentType: string,
): Promise<string> {
	const base64 = Buffer.from(buffer).toString("base64");
	const dataUrl = `data:${contentType};base64,${base64}`;

	const response = await fetch("https://api.openai.com/v1/chat/completions", {
		method: "POST",
		headers: {
			Authorization: `Bearer ${OPENAI_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: "gpt-4o",
			messages: [
				{ role: "system", content: SYSTEM_PROMPT },
				{
					role: "user",
					content: [
						{
							type: "text",
							text: "Please summarize this medical document.",
						},
						{
							type: "image_url",
							image_url: { url: dataUrl, detail: "high" },
						},
					],
				},
			],
			max_tokens: 500,
			temperature: 0.3,
		}),
	});

	if (!response.ok) {
		throw new Error(
			`OpenAI Vision API error: ${response.status} ${await response.text()}`,
		);
	}

	const data = (await response.json()) as {
		choices: Array<{ message: { content: string } }>;
	};
	return data.choices[0]?.message.content ?? "Summary unavailable.";
}
