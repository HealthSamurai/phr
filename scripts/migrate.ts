#!/usr/bin/env bun

/**
 * Simple migration runner for PHR
 *
 * Usage:
 *   bun scripts/migrate.ts up    — run all pending migrations
 *   bun scripts/migrate.ts down  — rollback last migration
 */

import { readdir } from "node:fs/promises";
import { join } from "node:path";

// Import db inline to respect DATABASE_URL from env
const { db } = await import("../server/db");

const MIGRATIONS_DIR = "./migrations";
const direction = process.argv[2] || "up";

async function ensureSchema() {
	await db`CREATE SCHEMA IF NOT EXISTS phr`;
	await db`
    CREATE TABLE IF NOT EXISTS phr.migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `;
}

async function getAppliedMigrations(): Promise<Set<string>> {
	const rows = await db`SELECT name FROM phr.migrations ORDER BY name`;
	return new Set(rows.map((r: { name: string }) => r.name));
}

async function runUp() {
	await ensureSchema();
	const applied = await getAppliedMigrations();

	const files = await readdir(MIGRATIONS_DIR);
	const upFiles = files.filter((f) => f.endsWith(".up.sql")).sort();

	let count = 0;
	for (const file of upFiles) {
		const name = file.replace(".up.sql", "");
		if (applied.has(name)) continue;

		const sql = await Bun.file(join(MIGRATIONS_DIR, file)).text();
		console.log(`Applying: ${name}`);
		await db.unsafe(sql);
		await db`INSERT INTO phr.migrations (name) VALUES (${name})`;
		count++;
	}

	console.log(
		count ? `Applied ${count} migration(s)` : "No pending migrations",
	);
}

async function runDown() {
	await ensureSchema();
	const applied = await getAppliedMigrations();
	const sorted = [...applied].sort().reverse();

	if (sorted.length === 0) {
		console.log("No migrations to rollback");
		return;
	}

	// biome-ignore lint/style/noNonNullAssertion: checked length > 0 above
	const last = sorted[0]!;
	const downFile = `${last}.down.sql`;
	const filePath = join(MIGRATIONS_DIR, downFile);

	const file = Bun.file(filePath);
	if (!(await file.exists())) {
		console.log(`No down migration found: ${downFile}`);
		process.exit(1);
	}

	const sql = await file.text();
	console.log(`Rolling back: ${last}`);
	await db.unsafe(sql);
	await db`DELETE FROM phr.migrations WHERE name = ${last}`;
	console.log("Rolled back");
}

if (direction === "up") {
	await runUp();
} else if (direction === "down") {
	await runDown();
} else {
	console.log("Usage: bun scripts/migrate.ts [up|down]");
	process.exit(1);
}

process.exit(0);
