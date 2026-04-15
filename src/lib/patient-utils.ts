/**
 * Shared patient display helpers — used across patient list, chart, practitioner views.
 */
import type { Patient } from "../fhir-types/hl7-fhir-r4-core/Patient";

export function getDisplayName(p: Patient): string {
	const name = p.name?.[0];
	if (!name) return "Unknown";
	const given = name.given?.join(" ") ?? "";
	return `${given} ${name.family ?? ""}`.trim() || "Unknown";
}

export function getInitials(p: Patient): string {
	const name = p.name?.[0];
	const g = name?.given?.[0]?.[0] ?? "";
	const f = name?.family?.[0] ?? "";
	return `${g}${f}`.toUpperCase();
}

export function getAge(birthDate?: string): string | null {
	if (!birthDate) return null;
	const birth = new Date(birthDate);
	const now = new Date();
	let age = now.getFullYear() - birth.getFullYear();
	const m = now.getMonth() - birth.getMonth();
	if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
	return `${age}`;
}

export function getPhone(p: Patient): string | null {
	return p.telecom?.find((t) => t.system === "phone")?.value ?? null;
}

export function statusVariant(
	status: string,
): "default" | "secondary" | "destructive" | "outline" {
	switch (status) {
		case "active":
			return "default";
		case "resolved":
		case "inactive":
		case "completed":
		case "stopped":
			return "secondary";
		case "severe":
			return "destructive";
		default:
			return "outline";
	}
}
