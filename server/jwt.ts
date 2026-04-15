/**
 * JWT signing utility for Aidbox authentication
 * Uses HS256 (HMAC-SHA256) via Web Crypto API
 */

const AIDBOX_CLIENT_SECRET = process.env.AIDBOX_CLIENT_SECRET;
if (!AIDBOX_CLIENT_SECRET) {
	throw new Error("AIDBOX_CLIENT_SECRET environment variable is required");
}
const JWT_ISSUER = "phr";
const JWT_TTL_SECONDS = 300;

function base64url(data: Uint8Array): string {
	return btoa(String.fromCharCode(...data))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

function base64urlEncode(str: string): string {
	return base64url(new TextEncoder().encode(str));
}

let cachedKey: CryptoKey | null = null;

async function getSigningKey(): Promise<CryptoKey> {
	if (cachedKey) return cachedKey;
	cachedKey = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(AIDBOX_CLIENT_SECRET),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	return cachedKey;
}

export async function signJwt(
	payload: Record<string, unknown>,
): Promise<string> {
	const header = base64urlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
	const body = base64urlEncode(JSON.stringify(payload));
	const signingInput = `${header}.${body}`;

	const key = await getSigningKey();
	const signature = await crypto.subtle.sign(
		"HMAC",
		key,
		new TextEncoder().encode(signingInput),
	);

	return `${signingInput}.${base64url(new Uint8Array(signature))}`;
}

export async function generateAidboxToken(
	username: string = "system",
): Promise<string> {
	const now = Math.floor(Date.now() / 1000);
	return signJwt({
		iss: JWT_ISSUER,
		sub: username,
		iat: now,
		exp: now + JWT_TTL_SECONDS,
	});
}
