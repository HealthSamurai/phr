/**
 * Request pipeline: guards and security headers.
 */

import type { UserRole } from "../types";
import { checkPatientAccess } from "./auth";
import { getCsrfTokenFromCookie } from "./csrf";
import { getSession } from "./session";

/**
 * Run API guards (auth, CSRF). Returns a Response if rejected, null if OK.
 */
export async function runApiGuards(
	req: Request,
	method: string,
	path: string,
): Promise<Response | null> {
	// Auth guard for API routes
	if (path.startsWith("/api/") && path !== "/api/health") {
		const guardUser = await getSession(req);
		if (!guardUser) {
			return new Response(JSON.stringify({ error: "Unauthorized" }), {
				status: 401,
				headers: { "Content-Type": "application/json" },
			});
		}
	}

	// CSRF guard for mutating API requests
	if (
		path.startsWith("/api/") &&
		["POST", "PUT", "DELETE", "PATCH"].includes(method)
	) {
		const csrfCookieToken = getCsrfTokenFromCookie(req);
		const csrfHeaderToken = req.headers.get("X-CSRF-Token");
		if (
			!csrfCookieToken ||
			!csrfHeaderToken ||
			csrfCookieToken !== csrfHeaderToken
		) {
			return new Response(JSON.stringify({ error: "CSRF validation failed" }), {
				status: 403,
				headers: { "Content-Type": "application/json" },
			});
		}
	}

	// Patient access guard — /api/patients/:id and /api/patients/:id/* require access
	if (path.match(/^\/api\/patients\/[a-zA-Z0-9-]+($|\/)/)) {
		const guardUser = await getSession(req);
		if (guardUser) {
			const accessDenied = checkPatientAccess(guardUser, path);
			if (accessDenied) return accessDenied;
		}
	}

	// Admin guard at pipeline level
	if (path.startsWith("/api/admin/")) {
		const guardUser = await getSession(req);
		if (!guardUser?.roles.includes("admin" as UserRole)) {
			return new Response(JSON.stringify({ error: "Admin access required" }), {
				status: 403,
				headers: { "Content-Type": "application/json" },
			});
		}
	}

	// Practitioner guard at pipeline level
	if (path.startsWith("/api/practitioner/")) {
		const guardUser = await getSession(req);
		if (!guardUser?.roles.includes("practitioner" as UserRole)) {
			return new Response(
				JSON.stringify({ error: "Practitioner access required" }),
				{ status: 403, headers: { "Content-Type": "application/json" } },
			);
		}
	}

	return null;
}

/**
 * Apply security headers to a response.
 */
export function addSecurityHeaders(
	response: Response,
	req: Request,
	url: URL,
): void {
	response.headers.set("X-Content-Type-Options", "nosniff");

	const ct = response.headers.get("Content-Type") || "";
	if (ct.startsWith("application/pdf") || ct.startsWith("image/")) {
		response.headers.set("X-Frame-Options", "SAMEORIGIN");
	} else {
		response.headers.set("X-Frame-Options", "DENY");
	}

	response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

	const requestOrigin = req.headers.get("Origin");
	if (requestOrigin) {
		const serverOrigin = `${url.protocol}//${url.host}`;
		if (requestOrigin === serverOrigin) {
			response.headers.set("Access-Control-Allow-Origin", serverOrigin);
			response.headers.set("Access-Control-Allow-Credentials", "true");
		}
	}

	if (response.headers.get("Content-Type")?.includes("text/html")) {
		response.headers.set(
			"Content-Security-Policy",
			"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self'; font-src 'self'; frame-src 'self' blob:",
		);
	}
}
