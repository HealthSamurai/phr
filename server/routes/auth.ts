/**
 * Auth routes: Google OAuth, login status, logout, session info.
 */

import type { PhrUser } from "../../src/fhir-types/phr-custom/PhrUser";
import { aidbox, withAidboxUser } from "../aidbox";

// In dev mode, redirect to Vite dev server after OAuth
const DEV_ORIGIN =
	process.env.NODE_ENV === "development" ? "http://localhost:5173" : "";

import { jsonResponse } from "../helpers";
import {
	csrfCookie,
	generateCsrfToken,
	getCsrfTokenFromCookie,
} from "../middleware/csrf";
import {
	clearSessionCookie,
	createSession,
	createSessionCookie,
	destroySession,
	getSession,
	getSessionId,
} from "../middleware/session";
import type { Router } from "../router";
import { UserRole } from "../types";

// OAuth configuration
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || "";
const GOOGLE_REDIRECT_URI =
	process.env.GOOGLE_REDIRECT_URI ||
	"http://localhost:3335/auth/google/callback";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";

interface GoogleUserInfo {
	id: string;
	email: string;
	verified_email: boolean;
	name: string;
	given_name: string;
	family_name: string;
	picture: string;
	hd?: string;
}

export function registerAuthRoutes(router: Router) {
	// GET /auth/me — current user info (for React SPA)
	router.get("/auth/me", async (req) => {
		const user = await getSession(req);
		if (!user) {
			return jsonResponse({ user: null }, 200);
		}

		// Also provide CSRF token for the SPA to use in API calls
		const csrfToken = getCsrfTokenFromCookie(req) || generateCsrfToken();
		const response = jsonResponse({
			user: {
				id: user.id,
				email: user.email,
				username: user.username,
				roles: user.roles,
				currentRole: user.currentRole,
				avatarUrl: user.avatarUrl,
			},
			csrfToken,
		});
		response.headers.append("Set-Cookie", csrfCookie(csrfToken));
		return response;
	});

	// GET /auth/google — redirect to Google OAuth
	router.get("/auth/google", async () => {
		if (!GOOGLE_CLIENT_ID) {
			return jsonResponse({ error: "Google OAuth is not configured" }, 500);
		}

		const state = crypto.randomUUID();
		const insecure =
			process.env.NODE_ENV === "development" ||
			process.env.INSECURE_COOKIES === "true";
		const secure = insecure ? "" : "; Secure";
		const stateCookie = `oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/${secure}; Max-Age=600`;

		const params = new URLSearchParams({
			client_id: GOOGLE_CLIENT_ID,
			redirect_uri: GOOGLE_REDIRECT_URI,
			response_type: "code",
			scope: "openid email profile",
			access_type: "offline",
			prompt: "select_account",
			state,
		});

		return new Response(null, {
			status: 302,
			headers: {
				Location: `${GOOGLE_AUTH_URL}?${params.toString()}`,
				"Set-Cookie": stateCookie,
			},
		});
	});

	// GET /auth/google/callback — handle OAuth callback
	router.get("/auth/google/callback", async (req) => {
		const url = new URL(req.url);
		const code = url.searchParams.get("code");
		const error = url.searchParams.get("error");
		const state = url.searchParams.get("state");

		const insecure =
			process.env.NODE_ENV === "development" ||
			process.env.INSECURE_COOKIES === "true";
		const secure = insecure ? "" : "; Secure";
		const clearStateCookie = `oauth_state=; HttpOnly; SameSite=Lax; Path=/${secure}; Max-Age=0`;

		// Validate CSRF state
		const cookieHeader = req.headers.get("Cookie") || "";
		const oauthState = cookieHeader
			.split(";")
			.map((c) => c.trim())
			.find((c) => c.startsWith("oauth_state="))
			?.split("=")[1];

		if (!state || !oauthState || state !== oauthState) {
			return new Response(null, {
				status: 302,
				headers: {
					Location: `${DEV_ORIGIN}/login?error=invalid_state`,
					"Set-Cookie": clearStateCookie,
				},
			});
		}

		if (error) {
			return new Response(null, {
				status: 302,
				headers: {
					Location: `/login?error=${encodeURIComponent(error)}`,
					"Set-Cookie": clearStateCookie,
				},
			});
		}

		if (!code) {
			return new Response(null, {
				status: 302,
				headers: {
					Location: `${DEV_ORIGIN}/login?error=no_code`,
					"Set-Cookie": clearStateCookie,
				},
			});
		}

		try {
			// Exchange code for tokens
			const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({
					code,
					client_id: GOOGLE_CLIENT_ID,
					client_secret: GOOGLE_CLIENT_SECRET,
					redirect_uri: GOOGLE_REDIRECT_URI,
					grant_type: "authorization_code",
				}),
			});

			if (!tokenResponse.ok) {
				console.error("Token exchange failed:", await tokenResponse.text());
				return new Response(null, {
					status: 302,
					headers: {
						Location: `${DEV_ORIGIN}/login?error=token_exchange_failed`,
						"Set-Cookie": clearStateCookie,
					},
				});
			}

			const tokens = (await tokenResponse.json()) as {
				access_token: string;
			};

			// Fetch user info
			const userInfoResponse = await fetch(GOOGLE_USERINFO_URL, {
				headers: { Authorization: `Bearer ${tokens.access_token}` },
			});

			if (!userInfoResponse.ok) {
				return new Response(null, {
					status: 302,
					headers: {
						Location: `${DEV_ORIGIN}/login?error=userinfo_failed`,
						"Set-Cookie": clearStateCookie,
					},
				});
			}

			const googleUser = (await userInfoResponse.json()) as GoogleUserInfo;

			// Find or create user in Aidbox
			const user = await withAidboxUser("system", () =>
				findOrCreateUser(googleUser),
			);

			if (!user) {
				return new Response(null, {
					status: 302,
					headers: {
						Location: `${DEV_ORIGIN}/login?error=user_creation_failed`,
						"Set-Cookie": clearStateCookie,
					},
				});
			}

			if (user.active === false) {
				return new Response(null, {
					status: 302,
					headers: {
						Location: `${DEV_ORIGIN}/login?error=account_deactivated`,
						"Set-Cookie": clearStateCookie,
					},
				});
			}

			// Update last login
			user.lastLoginAt = new Date().toISOString();
			await withAidboxUser("system", () =>
				aidbox.update(user as PhrUser & { id: string }),
			);

			// Create session
			const sessionId = await createSession(user.id ?? "");

			const headers = new Headers();
			headers.set("Location", `${DEV_ORIGIN}/`);
			headers.append("Set-Cookie", createSessionCookie(sessionId));
			headers.append("Set-Cookie", clearStateCookie);

			return new Response(null, { status: 303, headers });
		} catch (err) {
			console.error("Google OAuth error:", err);
			return new Response(null, {
				status: 302,
				headers: {
					Location: `${DEV_ORIGIN}/login?error=auth_failed`,
					"Set-Cookie": clearStateCookie,
				},
			});
		}
	});

	// POST /auth/logout
	router.post("/auth/logout", async (req) => {
		const sessionId = getSessionId(req);
		if (sessionId) {
			await destroySession(sessionId);
		}

		return new Response(JSON.stringify({ ok: true }), {
			status: 200,
			headers: {
				"Content-Type": "application/json",
				"Set-Cookie": clearSessionCookie(),
			},
		});
	});

	// GET /health — health check
	router.get("/health", async () => {
		const { db } = await import("../db");
		try {
			await db`SELECT 1`;
			return jsonResponse({
				status: "healthy",
				timestamp: new Date().toISOString(),
			});
		} catch {
			return jsonResponse(
				{
					status: "unhealthy",
					error: "Database connection failed",
				},
				503,
			);
		}
	});
}

async function findOrCreateUser(
	googleUser: GoogleUserInfo,
): Promise<PhrUser | null> {
	// Search by Google ID
	let bundle = await aidbox.search<PhrUser>("PhrUser", {
		"google-id": googleUser.id,
		_count: 1,
	});
	let user = bundle.entry?.[0]?.resource as PhrUser | undefined;

	if (!user) {
		// Check by email
		bundle = await aidbox.search<PhrUser>("PhrUser", {
			email: googleUser.email,
			_count: 1,
		});
		user = bundle.entry?.[0]?.resource as PhrUser | undefined;

		if (user) {
			// Link Google account
			user.googleId = googleUser.id;
			user.avatarUrl = googleUser.picture;
			await aidbox.update(user as PhrUser & { id: string });
		} else {
			// Create new user
			const username = googleUser.email.split("@")[0] ?? googleUser.email;
			const uniqueUsername = await generateUniqueUsername(username);

			const newUser: PhrUser = {
				resourceType: "PhrUser",
				email: googleUser.email,
				username: uniqueUsername,
				googleId: googleUser.id,
				firstName: googleUser.given_name,
				lastName: googleUser.family_name,
				avatarUrl: googleUser.picture,
				active: true,
				verified: true,
				roles: [UserRole.PATIENT],
				createdAt: new Date().toISOString(),
			};

			user = await aidbox.create(newUser);
		}
	} else {
		// Update avatar if changed
		if (user.avatarUrl !== googleUser.picture) {
			user.avatarUrl = googleUser.picture;
			await aidbox.update(user as PhrUser & { id: string });
		}
	}

	return user;
}

async function generateUniqueUsername(baseUsername: string): Promise<string> {
	let username = baseUsername;
	let counter = 1;

	while (true) {
		const bundle = await aidbox.search("PhrUser", {
			username,
			_count: 1,
		});

		if (!bundle.entry || bundle.entry.length === 0) {
			return username;
		}

		username = `${baseUsername}${counter}`;
		counter++;
	}
}
