/**
 * Auth utilities for the React SPA
 */

export interface AuthUser {
	id: string;
	email: string;
	username: string;
	roles: string[];
	currentRole?: string;
	avatarUrl?: string;
}

interface AuthResponse {
	user: AuthUser | null;
	csrfToken?: string;
}

let csrfToken: string | null = null;

export function getCsrfToken(): string | null {
	// Read from cookie (set by server)
	const match = document.cookie
		.split(";")
		.map((c) => c.trim())
		.find((c) => c.startsWith("csrf_token="));
	return match?.split("=")[1] ?? csrfToken;
}

export async function fetchAuthUser(): Promise<AuthUser | null> {
	const res = await fetch("/auth/me");
	if (!res.ok) return null;

	const data: AuthResponse = await res.json();
	if (data.csrfToken) {
		csrfToken = data.csrfToken;
	}
	return data.user;
}

export async function logout(): Promise<void> {
	const token = getCsrfToken();
	await fetch("/auth/logout", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(token ? { "X-CSRF-Token": token } : {}),
		},
	});
	window.location.href = "/login";
}

/**
 * Helper for authenticated API calls
 */
export async function apiFetch(
	url: string,
	options: RequestInit = {},
): Promise<Response> {
	const token = getCsrfToken();
	const headers = new Headers(options.headers);
	if (token) {
		headers.set("X-CSRF-Token", token);
	}
	if (!headers.has("Content-Type")) {
		headers.set("Content-Type", "application/json");
	}

	return fetch(url, { ...options, headers });
}
