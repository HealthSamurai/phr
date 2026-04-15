import type { SQL } from "bun";
import type { UserRole } from "./types";

export interface SessionUser {
	id: string;
	email: string;
	username: string;
	roles: UserRole[];
	currentRole?: UserRole;
	avatarUrl?: string;
	patientIds: string[];
}

export interface Context {
	db: SQL;
	user?: SessionUser;
	csrfToken?: string;
}

export const newContext = (
	db: SQL,
	user?: SessionUser,
	csrfToken?: string,
): Context => {
	return { db, user, csrfToken };
};
