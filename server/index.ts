// PHR App — Bun server entry point
// Serves React SPA (static files) + API routes

import { addSecurityHeaders, runApiGuards } from "./middleware/pipeline";
import { Router } from "./router";
import { registerApiRoutes } from "./routes/api";
import { registerAuthRoutes } from "./routes/auth";

const router = new Router();

registerAuthRoutes(router);
registerApiRoutes(router);

// Logging
function log(
	level: "info" | "warn" | "error",
	method: string,
	path: string,
	status: number,
	ms: number,
) {
	const timestamp = new Date().toISOString();
	const statusColor =
		status >= 500 ? "\x1b[31m" : status >= 400 ? "\x1b[33m" : "\x1b[32m";
	const reset = "\x1b[0m";
	const levelColor =
		level === "error" ? "\x1b[31m" : level === "warn" ? "\x1b[33m" : "\x1b[36m";
	console.log(
		`${timestamp} ${levelColor}${level.toUpperCase()}${reset} ${method} ${path} ${statusColor}${status}${reset} ${ms}ms`,
	);
}

// Resolve static files from Vite build output
const STATIC_DIR = "./dist";

function getContentType(path: string): string {
	if (path.endsWith(".html")) return "text/html; charset=utf-8";
	if (path.endsWith(".js")) return "application/javascript";
	if (path.endsWith(".css")) return "text/css";
	if (path.endsWith(".json")) return "application/json";
	if (path.endsWith(".svg")) return "image/svg+xml";
	if (path.endsWith(".png")) return "image/png";
	if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
	if (path.endsWith(".ico")) return "image/x-icon";
	if (path.endsWith(".woff2")) return "font/woff2";
	if (path.endsWith(".woff")) return "font/woff";
	return "application/octet-stream";
}

const PORT = parseInt(process.env.PORT || "3335", 10);

Bun.serve({
	port: PORT,
	idleTimeout: 120,
	async fetch(req) {
		const start = performance.now();
		const url = new URL(req.url);
		const method = req.method;
		const path = url.pathname;

		// CORS preflight
		if (method === "OPTIONS") {
			return new Response(null, { status: 204 });
		}

		// API guards (auth, CSRF, patient access)
		const guardResponse = await runApiGuards(req, method, path);
		if (guardResponse) {
			const ms = Math.round(performance.now() - start);
			const level = guardResponse.status >= 500 ? "error" : "warn";
			log(level, method, path, guardResponse.status, ms);
			return guardResponse;
		}

		let response: Response;

		try {
			// Try router-matched routes first (API + auth)
			const match = router.match(method, path);
			if (match) {
				response = await match.handler(req, match.params);
			}
			// Serve static files from Vite build output
			else if (method === "GET") {
				const filePath = `${STATIC_DIR}${path}`;
				const file = Bun.file(filePath);

				if (await file.exists()) {
					response = new Response(file, {
						headers: {
							"Content-Type": getContentType(path),
							// Cache hashed assets aggressively
							...(path.includes("/assets/")
								? { "Cache-Control": "public, max-age=31536000, immutable" }
								: {}),
						},
					});
				} else {
					// SPA fallback: serve index.html for client-side routing
					const indexFile = Bun.file(`${STATIC_DIR}/index.html`);
					if (await indexFile.exists()) {
						response = new Response(indexFile, {
							headers: { "Content-Type": "text/html; charset=utf-8" },
						});
					} else {
						response = new Response("Not Found", { status: 404 });
					}
				}
			} else {
				response = new Response("Not Found", { status: 404 });
			}
		} catch (err) {
			const ms = Math.round(performance.now() - start);
			log("error", method, path, 500, ms);
			console.error(err);
			response = new Response("Internal Server Error", { status: 500 });
		}

		addSecurityHeaders(response, req, url);

		const ms = Math.round(performance.now() - start);
		const level =
			response.status >= 500
				? "error"
				: response.status >= 400
					? "warn"
					: "info";
		log(level, method, path, response.status, ms);

		return response;
	},
});

console.log(`PHR app running at http://localhost:${PORT}`);
