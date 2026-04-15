/**
 * Shared server response and FHIR helpers
 */

export function jsonResponse(data: unknown, status = 200): Response {
	return new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

export function jsonError(message: string, status = 400): Response {
	return jsonResponse({ error: message }, status);
}

/** Sanitize a text field for FHIR writes — trim and enforce max length */
export function sanitizeText(
	value: string | undefined,
	maxLength = 500,
): string | undefined {
	if (!value) return undefined;
	const trimmed = value.trim();
	if (trimmed.length === 0) return undefined;
	return trimmed.slice(0, maxLength);
}

/** Validate that a value is one of the allowed options */
export function validateEnum<T extends string>(
	value: string | undefined,
	allowed: readonly T[],
	fallback?: T,
): T | undefined {
	if (!value) return fallback;
	return allowed.includes(value as T) ? (value as T) : fallback;
}

/** Normalize date to FHIR format yyyy-mm-dd. Accepts dd.mm.yyyy or yyyy-mm-dd. */
export function toFhirDate(value: string | undefined): string | undefined {
	if (!value) return undefined;
	if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
	const parts = value.split(".");
	if (parts.length === 3 && parts[2]?.length === 4) {
		return `${parts[2]}-${parts[1]}-${parts[0]}`;
	}
	return undefined;
}
