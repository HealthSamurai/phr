/**
 * Auth wrapper helpers for route handlers.
 */

import { withAidboxUser } from "../aidbox";
import {
	csrfCookie,
	generateCsrfToken,
	getCsrfTokenFromCookie,
} from "../middleware/csrf";
import { getSession } from "../middleware/session";
import type { RouteHandler } from "../router";

/**
 * Wrap an API handler with Aidbox user context.
 */
export function withUser(handler: RouteHandler): RouteHandler {
	return async (req, params) => {
		const user = await getSession(req);
		return withAidboxUser(user?.username, () => handler(req, params));
	};
}

/**
 * Wrap a handler with auth context + CSRF cookie for the SPA.
 * Sets CSRF token cookie so the React app can read it.
 */
export function withCsrf(handler: RouteHandler): RouteHandler {
	return async (req, params) => {
		const csrfToken = getCsrfTokenFromCookie(req) || generateCsrfToken();
		const response = await handler(req, params);
		if (response.headers.get("Content-Type")?.includes("text/html")) {
			response.headers.append("Set-Cookie", csrfCookie(csrfToken));
		}
		return response;
	};
}
