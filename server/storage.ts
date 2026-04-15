/**
 * File storage — local filesystem under data/files/{patientId}/{docId}/
 */

import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const BASE_DIR = resolve("./data/files");

/** Validate path components to prevent directory traversal */
function validatePathComponent(value: string, name: string): void {
	if (!value || /[/\\]/.test(value) || value.includes("..")) {
		throw new Error(`Invalid ${name}: path traversal attempt`);
	}
}

function safePath(patientId: string, docId: string, filename: string): string {
	validatePathComponent(patientId, "patientId");
	validatePathComponent(docId, "docId");
	validatePathComponent(filename, "filename");
	const filePath = resolve(join(BASE_DIR, patientId, docId, filename));
	// Ensure resolved path is still under BASE_DIR
	if (!filePath.startsWith(BASE_DIR)) {
		throw new Error("Invalid file path: outside storage directory");
	}
	return filePath;
}

export async function saveFile(
	patientId: string,
	docId: string,
	filename: string,
	data: ArrayBuffer,
): Promise<string> {
	const filePath = safePath(patientId, docId, filename);
	await mkdir(join(BASE_DIR, patientId, docId), { recursive: true });
	await Bun.write(filePath, data);
	return filePath;
}

export async function getFile(
	patientId: string,
	docId: string,
	filename: string,
): Promise<ReturnType<typeof Bun.file>> {
	return Bun.file(safePath(patientId, docId, filename));
}

export function getFilePath(
	patientId: string,
	docId: string,
	filename: string,
): string {
	return safePath(patientId, docId, filename);
}
