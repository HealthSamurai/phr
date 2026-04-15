/**
 * Build init-bundle.json from individual FHIR definition files
 *
 * Usage: bun scripts/build-init-bundle.ts
 */

import { readdir } from "node:fs/promises";
import { basename, join } from "node:path";

const DEFINITIONS_DIR = "./fhir/definitions";
const OUTPUT_FILE = "./init-bundle.json";

const FOLDER_ORDER = [
	"access-control",
	"custom-resources",
	"search-parameters",
	"questionnaires",
];

interface BundleEntry {
	request: {
		method: "PUT";
		url: string;
	};
	resource: Record<string, unknown>;
}

function getResourceUrl(resource: Record<string, unknown>): string {
	const resourceType = resource.resourceType as string;
	const id = resource.id as string;
	return `/${resourceType}/${id}`;
}

async function readJsonFiles(
	dirPath: string,
): Promise<Record<string, unknown>[]> {
	const resources: Record<string, unknown>[] = [];

	try {
		const files = await readdir(dirPath);
		const jsonFiles = files.filter((f) => f.endsWith(".json")).sort();

		for (const file of jsonFiles) {
			const filePath = join(dirPath, file);
			const content = await Bun.file(filePath).text();
			try {
				const resource = JSON.parse(content);
				resources.push(resource);
				console.log(`  + ${basename(file)}`);
			} catch {
				console.error(`  x ${basename(file)}: Invalid JSON`);
			}
		}
	} catch {
		console.log("  (empty or not found)");
	}

	return resources;
}

async function buildBundle(): Promise<void> {
	console.log("Building init-bundle.json from FHIR definitions...\n");

	const entries: BundleEntry[] = [];

	for (const folder of FOLDER_ORDER) {
		const folderPath = join(DEFINITIONS_DIR, folder);
		console.log(`${folder}/`);

		const resources = await readJsonFiles(folderPath);

		for (const resource of resources) {
			// Inject JWT secret from env
			if (
				resource.resourceType === "TokenIntrospector" &&
				typeof resource.jwt === "object" &&
				resource.jwt !== null &&
				process.env.AIDBOX_CLIENT_SECRET
			) {
				(resource.jwt as Record<string, unknown>).secret =
					process.env.AIDBOX_CLIENT_SECRET;
			}

			entries.push({
				request: {
					method: "PUT",
					url: getResourceUrl(resource),
				},
				resource,
			});
		}

		console.log("");
	}

	const bundle = {
		type: "transaction",
		resourceType: "Bundle",
		entry: entries,
	};

	await Bun.write(OUTPUT_FILE, `${JSON.stringify(bundle, null, 2)}\n`);

	console.log(`Generated ${OUTPUT_FILE} (${entries.length} resources)`);
}

buildBundle().catch((err) => {
	console.error("Error building bundle:", err);
	process.exit(1);
});
