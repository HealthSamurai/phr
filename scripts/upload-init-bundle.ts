#!/usr/bin/env bun

import { $ } from "bun";

const AIDBOX_URL = process.env.AIDBOX_URL || "http://localhost:8080";

async function getAidboxRootPassword(): Promise<string> {
	const content = await Bun.file("./docker-compose.yml").text();
	const match = content.match(/BOX_ROOT_CLIENT_SECRET:\s*(.+)/);
	return match?.[1]?.trim() || "";
}

async function isAidboxHealthy(): Promise<boolean> {
	try {
		const response = await fetch(`${AIDBOX_URL}/health`, {
			signal: AbortSignal.timeout(2000),
		});
		return response.ok;
	} catch {
		return false;
	}
}

// Rebuild
console.log("Rebuilding init bundle...");
const buildResult = await $`bun scripts/build-init-bundle.ts`.quiet().nothrow();
if (buildResult.exitCode !== 0) {
	console.log("Init bundle build failed:");
	console.log(buildResult.stderr.toString());
	process.exit(1);
}
console.log("Init bundle built");

// Check Aidbox
if (!(await isAidboxHealthy())) {
	console.log(`Aidbox not healthy at ${AIDBOX_URL}`);
	process.exit(1);
}

// Upload
const rootPassword = await getAidboxRootPassword();
if (!rootPassword) {
	console.log("Could not read BOX_ROOT_CLIENT_SECRET from docker-compose.yml");
	process.exit(1);
}

console.log("Uploading init bundle to Aidbox...");
const bundle = await Bun.file("./init-bundle.json").text();
const auth = `Basic ${btoa(`root:${rootPassword}`)}`;
try {
	const res = await fetch(`${AIDBOX_URL}/fhir`, {
		method: "POST",
		headers: {
			"Content-Type": "application/fhir+json",
			Authorization: auth,
		},
		body: bundle,
		signal: AbortSignal.timeout(60000),
	});
	if (res.ok) {
		const data = (await res.json()) as { entry?: unknown[] };
		console.log(`Init bundle loaded (${data.entry?.length || 0} resources)`);
	} else {
		const text = await res.text();
		console.log(`Upload failed (${res.status}): ${text.slice(0, 200)}`);
		process.exit(1);
	}
} catch (e: unknown) {
	console.log(`Upload error: ${e instanceof Error ? e.message : String(e)}`);
	process.exit(1);
}
