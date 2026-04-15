/**
 * Authentication and authorization middleware
 */

import type { Context, SessionUser } from "../context";
import { newContext } from "../context";
import { UserRole } from "../types";
import { getSession } from "./session";

export type Handler = (
	ctx: Context,
	req: Request,
) => Response | Promise<Response>;

export function checkPatientAccess(
	user: SessionUser,
	url: string,
): Response | null {
	const match = url.match(/\/api\/patients\/([a-zA-Z0-9-]+)/);
	const patientId = match?.[1];

	if (!patientId || patientId === "new") {
		return null;
	}

	if (user.roles.includes(UserRole.ADMIN)) {
		return null;
	}

	if (!user.patientIds?.includes(patientId)) {
		return new Response(
			JSON.stringify({ error: "Forbidden - no access to this patient" }),
			{
				status: 403,
				headers: { "Content-Type": "application/json" },
			},
		);
	}

	return null;
}

export function withAuth(handler: Handler): Handler {
	return async (ctx: Context, req: Request) => {
		const user = await getSession(req);
		const contextWithUser = newContext(ctx.db, user);
		return handler(contextWithUser, req);
	};
}

export function requireAuth(handler: Handler): Handler {
	return async (ctx: Context, req: Request) => {
		if (!ctx.user) {
			return new Response(null, {
				status: 303,
				headers: {
					Location: `/login?redirect=${encodeURIComponent(new URL(req.url).pathname)}`,
				},
			});
		}
		return handler(ctx, req);
	};
}

export function requireRole(role: UserRole, handler: Handler): Handler {
	return async (ctx: Context, req: Request) => {
		if (!ctx.user) {
			return new Response(null, {
				status: 303,
				headers: {
					Location: `/login?redirect=${encodeURIComponent(new URL(req.url).pathname)}`,
				},
			});
		}

		if (!ctx.user.roles.includes(role)) {
			return new Response("Access Denied", { status: 403 });
		}

		return handler(ctx, req);
	};
}
