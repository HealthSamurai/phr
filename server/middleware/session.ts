/**
 * Session management using database-backed storage
 */

import type { PhrUser } from "../../src/fhir-types/phr-custom/PhrUser";
import { aidbox } from "../aidbox";
import type { SessionUser } from "../context";
import { db } from "../db";
import type { UserRole } from "../types";

function generateSessionId(): string {
	return crypto.randomUUID();
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
	if (!cookieHeader) return {};

	return cookieHeader.split(";").reduce(
		(cookies, cookie) => {
			const [name, value] = cookie.trim().split("=");
			if (name && value) {
				cookies[name] = decodeURIComponent(value);
			}
			return cookies;
		},
		{} as Record<string, string>,
	);
}

export async function getSession(
	req: Request,
): Promise<SessionUser | undefined> {
	const cookies = parseCookies(req.headers.get("Cookie"));
	const sessionId = cookies.session_id;

	if (!sessionId) return undefined;

	const [session] = await db`
    SELECT data, expires_at
    FROM phr.user_sessions
    WHERE id = ${sessionId}
    AND expires_at > NOW()
  `;

	if (!session) return undefined;

	const sessionData =
		typeof session.data === "string" ? JSON.parse(session.data) : session.data;

	return sessionData as SessionUser;
}

/**
 * Create a new session for a PhrUser
 */
export async function createSession(userId: string): Promise<string> {
	const user = await aidbox.get<PhrUser>("PhrUser", userId);

	if (!user) {
		throw new Error("User not found");
	}

	const roles = (user.roles || []) as UserRole[];

	// Extract patient IDs from user extensions (both self and physician links)
	const patientIds: string[] = (user.extension ?? [])
		.filter((ext) => ext.url === "urn:oid:phr:patient-link")
		.map((ext) => {
			const ref = (ext.extension ?? []).find((e) => e.url === "resource")
				?.valueReference?.reference;
			return ref?.replace("Patient/", "") ?? "";
		})
		.filter(Boolean);

	const sessionUser: SessionUser = {
		id: user.id ?? userId,
		email: user.email,
		username: user.username,
		roles,
		currentRole: roles[0],
		avatarUrl: user.avatarUrl || undefined,
		patientIds,
	};

	const sessionId = generateSessionId();
	const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

	await db`
    INSERT INTO phr.user_sessions (id, user_id, data, expires_at)
    VALUES (${sessionId}, ${userId}, ${JSON.stringify(sessionUser)}, ${expiresAt})
  `;

	return sessionId;
}

export async function destroySession(sessionId: string): Promise<void> {
	await db`DELETE FROM phr.user_sessions WHERE id = ${sessionId}`;
}

export function createSessionCookie(sessionId: string): string {
	const insecure =
		process.env.NODE_ENV === "development" ||
		process.env.INSECURE_COOKIES === "true";
	const secure = insecure ? "" : "; Secure";
	return `session_id=${sessionId}; HttpOnly; SameSite=Lax; Path=/${secure}; Max-Age=${60 * 60 * 24 * 7}`;
}

export function clearSessionCookie(): string {
	const insecure =
		process.env.NODE_ENV === "development" ||
		process.env.INSECURE_COOKIES === "true";
	const secure = insecure ? "" : "; Secure";
	return `session_id=; HttpOnly; SameSite=Lax; Path=/${secure}; Max-Age=0`;
}

export function getSessionId(req: Request): string | undefined {
	const cookies = parseCookies(req.headers.get("Cookie"));
	return cookies.session_id;
}

export async function switchRole(
	sessionId: string,
	newRole: UserRole,
): Promise<boolean> {
	const [session] = await db`
    SELECT data, expires_at
    FROM phr.user_sessions
    WHERE id = ${sessionId}
    AND expires_at > NOW()
  `;

	if (!session) return false;

	const sessionData =
		typeof session.data === "string" ? JSON.parse(session.data) : session.data;
	const sessionUser = sessionData as SessionUser;

	if (!sessionUser.roles.includes(newRole)) {
		return false;
	}

	sessionUser.currentRole = newRole;

	await db`
    UPDATE phr.user_sessions
    SET data = ${JSON.stringify(sessionUser)}
    WHERE id = ${sessionId}
  `;

	return true;
}

export async function invalidateUserSessions(userId: string): Promise<void> {
	await db`DELETE FROM phr.user_sessions WHERE user_id = ${userId}`;
}

/**
 * Add a patientId to all active sessions for a user.
 * Call this when a new patient is linked to avoid requiring re-login.
 */
export async function addPatientIdToSessions(
	userId: string,
	patientId: string,
): Promise<void> {
	const sessions = await db`
    SELECT id, data FROM phr.user_sessions
    WHERE user_id = ${userId} AND expires_at > NOW()
  `;
	for (const session of sessions) {
		const data =
			typeof session.data === "string"
				? JSON.parse(session.data)
				: session.data;
		const sessionUser = data as SessionUser;
		if (!sessionUser.patientIds.includes(patientId)) {
			sessionUser.patientIds.push(patientId);
			await db`
        UPDATE phr.user_sessions
        SET data = ${JSON.stringify(sessionUser)}
        WHERE id = ${session.id}
      `;
		}
	}
}
