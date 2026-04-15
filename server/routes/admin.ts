/**
 * Admin API routes — user management, role assignment
 */

import type { PhrUser } from "../../src/fhir-types/phr-custom/PhrUser";
import { aidbox, withAidboxUser } from "../aidbox";
import { jsonError, jsonResponse } from "../helpers";
import { getSession } from "../middleware/session";
import type { Router } from "../router";
import { UserRole } from "../types";

async function requireAdmin(req: Request) {
	const session = await getSession(req);
	if (!session) return { error: jsonError("Unauthorized", 401) };
	if (!session.roles.includes(UserRole.ADMIN)) {
		return { error: jsonError("Forbidden — admin only", 403) };
	}
	return { session };
}

export function registerAdminRoutes(router: Router) {
	// GET /api/admin/all-patients — list all Patient resources (for assignment UI)
	router.get("/api/admin/all-patients", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Patient", {
				_sort: "-_lastUpdated",
				_count: 200,
			});
			const patients = (bundle.entry ?? [])
				.map((e) => e.resource as Record<string, unknown>)
				.filter(Boolean)
				.map((p) => {
					const name = (
						p.name as Array<{ given?: string[]; family?: string }>
					)?.[0];
					const display =
						`${name?.given?.join(" ") ?? ""} ${name?.family ?? ""}`.trim() ||
						"Unknown";
					return { id: p.id as string, name: display };
				});
			return jsonResponse(patients);
		});
	});

	// GET /api/admin/users — list all users
	router.get("/api/admin/users", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("PhrUser", {
				_sort: "-_lastUpdated",
				_count: 200,
			});

			const users = (bundle.entry ?? [])
				.map((e) => e.resource as PhrUser | undefined)
				.filter(Boolean)
				.map((u) => {
					const practLink = (u.extension ?? []).find(
						(ext) => ext.url === "urn:oid:phr:practitioner-link",
					);
					const practRef = (
						practLink as { valueReference?: { reference?: string } } | undefined
					)?.valueReference?.reference;
					const assignedPatients = (u.extension ?? [])
						.filter((ext) => ext.url === "urn:oid:phr:patient-link")
						.filter((ext) =>
							(ext.extension ?? []).some(
								(e) => e.url === "relationship" && e.valueCode === "physician",
							),
						).length;
					return {
						id: u.id,
						email: u.email,
						username: u.username,
						firstName: u.firstName,
						lastName: u.lastName,
						roles: u.roles ?? [],
						active: u.active ?? true,
						lastLoginAt: u.lastLoginAt,
						createdAt: u.createdAt,
						practitionerId: practRef?.replace("Practitioner/", "") ?? null,
						assignedPatients,
					};
				});

			return jsonResponse(users);
		});
	});

	// GET /api/admin/users/:userId — get single user
	router.get("/api/admin/users/:userId", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		const userId = new URL(req.url).pathname.split("/").pop() ?? "";

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", userId);
			return jsonResponse({
				id: user.id,
				email: user.email,
				username: user.username,
				firstName: user.firstName,
				lastName: user.lastName,
				roles: user.roles ?? [],
				active: user.active ?? true,
				lastLoginAt: user.lastLoginAt,
				createdAt: user.createdAt,
			});
		});
	});

	// PUT /api/admin/users/:userId/roles — update user roles
	router.put("/api/admin/users/:userId/roles", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		const parts = new URL(req.url).pathname.split("/");
		const userId = parts[4] ?? "";

		const body = (await req.json()) as { roles: string[] };
		if (!body.roles || body.roles.length === 0) {
			return jsonError("At least one role is required");
		}

		// Validate roles
		const validRoles = Object.values(UserRole) as string[];
		const roles = body.roles.filter((r) => validRoles.includes(r));
		if (roles.length === 0) {
			return jsonError("No valid roles provided");
		}

		// Prevent admin from removing their own admin role
		if (userId === session.id && !roles.includes(UserRole.ADMIN)) {
			return jsonError("Cannot remove your own admin role");
		}

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", userId);
			const updated = await aidbox.update({
				...user,
				id: userId,
				roles,
			} as PhrUser & { id: string });
			return jsonResponse({
				id: updated.id,
				roles: updated.roles,
			});
		});
	});

	// PUT /api/admin/users/:userId/status — activate/deactivate user
	router.put("/api/admin/users/:userId/status", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		const parts = new URL(req.url).pathname.split("/");
		const userId = parts[4] ?? "";

		const body = (await req.json()) as { active: boolean };

		// Prevent admin from deactivating themselves
		if (userId === session.id && !body.active) {
			return jsonError("Cannot deactivate your own account");
		}

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", userId);
			const updated = await aidbox.update({
				...user,
				id: userId,
				active: body.active,
			} as PhrUser & { id: string });
			return jsonResponse({
				id: updated.id,
				active: updated.active,
			});
		});
	});

	// POST /api/admin/users/:userId/practitioner — create Practitioner and link to user
	router.post("/api/admin/users/:userId/practitioner", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		const parts = new URL(req.url).pathname.split("/");
		const userId = parts[4] ?? "";

		const body = (await req.json()) as {
			specialty?: string;
		};

		return withAidboxUser(session.username, async () => {
			const user = await aidbox.get<PhrUser>("PhrUser", userId);

			// Check user has practitioner role
			if (!user.roles?.includes("practitioner")) {
				return jsonError("User must have practitioner role first");
			}

			// Check if already linked
			const existingLink = (user.extension ?? []).find(
				(ext) => ext.url === "urn:oid:phr:practitioner-link",
			);
			if (existingLink) {
				return jsonError("User already has a linked Practitioner", 409);
			}

			// Create Practitioner resource
			const practitioner = await aidbox.create({
				resourceType: "Practitioner",
				active: true,
				name: [
					{
						given: user.firstName ? [user.firstName] : undefined,
						family: user.lastName,
					},
				],
				telecom: [{ system: "email", value: user.email }],
				qualification: body.specialty
					? [{ code: { text: body.specialty } }]
					: undefined,
			} as Record<string, unknown>);

			// Link to user via extension
			const extensions = [...(user.extension ?? [])];
			extensions.push({
				url: "urn:oid:phr:practitioner-link",
				valueReference: {
					reference: `Practitioner/${practitioner.id}`,
				},
			} as NonNullable<PhrUser["extension"]>[number]);

			await aidbox.update({
				...user,
				id: userId,
				extension: extensions,
			} as PhrUser & { id: string });

			return jsonResponse(practitioner, 201);
		});
	});

	// POST /api/admin/practitioners/:practitionerId/patients — assign patient to practitioner
	router.post(
		"/api/admin/practitioners/:practitionerId/patients",
		async (req) => {
			const { session, error } = await requireAdmin(req);
			if (error) return error;

			const parts = new URL(req.url).pathname.split("/");
			const practitionerId = parts[4] ?? "";

			const body = (await req.json()) as { patientId: string };
			if (!body.patientId) return jsonError("patientId is required");

			return withAidboxUser(session.username, async () => {
				// Find the user linked to this practitioner
				const userBundle = await aidbox.search("PhrUser", {
					_count: 200,
				});

				const practitionerUser = (userBundle.entry ?? [])
					.map((e) => e.resource as PhrUser | undefined)
					.filter(Boolean)
					.find((u) =>
						(u.extension ?? []).some(
							(ext) =>
								ext.url === "urn:oid:phr:practitioner-link" &&
								(
									ext as {
										valueReference?: { reference?: string };
									}
								).valueReference?.reference ===
									`Practitioner/${practitionerId}`,
						),
					);

				if (!practitionerUser) {
					return jsonError("Practitioner user not found", 404);
				}

				// Add patient link with "physician" relationship
				const extensions = [...(practitionerUser.extension ?? [])];

				// Check not already linked as physician
				const alreadyLinked = extensions.some(
					(ext) =>
						ext.url === "urn:oid:phr:patient-link" &&
						(ext.extension ?? []).some(
							(e) =>
								e.url === "resource" &&
								e.valueReference?.reference === `Patient/${body.patientId}`,
						) &&
						(ext.extension ?? []).some(
							(e) => e.url === "relationship" && e.valueCode === "physician",
						),
				);
				if (alreadyLinked) {
					return jsonError("Patient already assigned", 409);
				}

				extensions.push({
					url: "urn:oid:phr:patient-link",
					extension: [
						{
							url: "resource",
							valueReference: {
								reference: `Patient/${body.patientId}`,
							},
						},
						{ url: "isPrimary", valueBoolean: false },
						{ url: "relationship", valueCode: "physician" },
					],
				} as NonNullable<PhrUser["extension"]>[number]);

				await aidbox.update({
					...practitionerUser,
					id: practitionerUser.id ?? "",
					extension: extensions,
				} as PhrUser & { id: string });

				return jsonResponse({ ok: true }, 201);
			});
		},
	);

	// GET /api/admin/practitioners — list all practitioners with user info
	router.get("/api/admin/practitioners", async (req) => {
		const { session, error } = await requireAdmin(req);
		if (error) return error;

		return withAidboxUser(session.username, async () => {
			const bundle = await aidbox.search("Practitioner", {
				_count: 200,
			});

			const practitioners = (bundle.entry ?? [])
				.map((e) => e.resource as Record<string, unknown>)
				.filter(Boolean)
				.map((p) => ({
					id: p.id,
					name:
						((p.name as Array<{ given?: string[]; family?: string }>)?.[0]
							?.given?.[0] ?? "") +
						" " +
						((p.name as Array<{ given?: string[]; family?: string }>)?.[0]
							?.family ?? ""),
					specialty:
						(
							p.qualification as Array<{
								code?: { text?: string };
							}>
						)?.[0]?.code?.text ?? "",
					active: p.active as boolean,
				}));

			return jsonResponse(practitioners);
		});
	});
}
