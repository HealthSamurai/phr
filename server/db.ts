import { SQL } from "bun";

function parseConnectionString() {
	const url = process.env.DATABASE_URL;
	if (url) {
		const parsed = new URL(url);
		return {
			hostname: parsed.hostname,
			port: parseInt(parsed.port, 10) || 5432,
			database: parsed.pathname.slice(1),
			username: parsed.username,
			password: parsed.password,
		};
	}

	return {
		hostname: "localhost",
		port: 5433,
		database: "aidbox",
		username: "postgres",
		password: "postgres",
	};
}

export const DB_CONFIG = parseConnectionString();

export function createConnection() {
	return new SQL({
		hostname: DB_CONFIG.hostname,
		port: DB_CONFIG.port,
		database: DB_CONFIG.database,
		username: DB_CONFIG.username,
		password: DB_CONFIG.password,
		max: 20,
		idleTimeout: 30,
		maxLifetime: 3600,
		connectionTimeout: 10,
	});
}

export const db = createConnection();
