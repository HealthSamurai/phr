/**
 * Application-wide types and enums
 */

export enum UserRole {
	PATIENT = "patient",
	PRACTITIONER = "practitioner",
	ADMIN = "admin",
}

export function isValidUserRole(role: string): role is UserRole {
	return Object.values(UserRole).includes(role as UserRole);
}

export function getUserRoles(): UserRole[] {
	return Object.values(UserRole);
}

export const roleDisplayNames: Record<UserRole, string> = {
	[UserRole.PATIENT]: "Patient",
	[UserRole.PRACTITIONER]: "Practitioner",
	[UserRole.ADMIN]: "Admin",
};

export const roleDefaultPages: Record<UserRole, string> = {
	[UserRole.PATIENT]: "health-record",
	[UserRole.PRACTITIONER]: "practitioner/patients",
	[UserRole.ADMIN]: "patients",
};

export function getRoleHomePath(role: UserRole): string {
	return `/${roleDefaultPages[role]}`;
}
