/**
 * CSRF protection using double-submit cookie pattern.
 */

const CSRF_COOKIE = "csrf_token";
const CSRF_FIELD = "_csrf";

export function generateCsrfToken(): string {
	return crypto.randomUUID();
}

export function csrfCookie(token: string): string {
	const insecure =
		process.env.NODE_ENV === "development" ||
		process.env.INSECURE_COOKIES === "true";
	const secure = insecure ? "" : "; Secure";
	return `${CSRF_COOKIE}=${token}; SameSite=Lax; Path=/${secure}; Max-Age=${60 * 60 * 4}`;
}

export function getCsrfTokenFromCookie(req: Request): string | undefined {
	const cookieHeader = req.headers.get("Cookie") || "";
	const match = cookieHeader
		.split(";")
		.map((c) => c.trim())
		.find((c) => c.startsWith(`${CSRF_COOKIE}=`));
	return match?.split("=")[1];
}

export async function validateCsrf(
	req: Request,
	formData?: { get(name: string): { toString(): string } | null },
): Promise<boolean> {
	const cookieToken = getCsrfTokenFromCookie(req);
	if (!cookieToken) return false;

	if (formData) {
		const fieldToken = formData.get(CSRF_FIELD)?.toString();
		return !!fieldToken && fieldToken === cookieToken;
	}

	const headerToken = req.headers.get("X-CSRF-Token");
	return !!headerToken && headerToken === cookieToken;
}

export { CSRF_FIELD };
