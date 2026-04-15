import {
	Badge,
	Button,
	Card,
	CardContent,
	Checkbox,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Input,
	Label,
} from "@health-samurai/react-components";
import { createFileRoute } from "@tanstack/react-router";
import {
	Loader2,
	Shield,
	ShieldCheck,
	Stethoscope,
	UserPlus,
	UserX,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../../lib/auth";

export const Route = createFileRoute("/_app/admin/users")({
	component: AdminUsersPage,
});

interface UserEntry {
	id: string;
	email: string;
	username: string;
	firstName?: string;
	lastName?: string;
	roles: string[];
	active: boolean;
	lastLoginAt?: string;
	practitionerId: string | null;
	assignedPatients: number;
}

function AdminUsersPage() {
	const [users, setUsers] = useState<UserEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [rolesDialogUser, setRolesDialogUser] = useState<UserEntry | null>(
		null,
	);
	const [assignDialogUser, setAssignDialogUser] = useState<UserEntry | null>(
		null,
	);

	const load = useCallback(() => {
		apiFetch("/api/admin/users")
			.then((r) => r.json())
			.then((data: UserEntry[]) => {
				setUsers(data);
				setLoading(false);
			});
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function toggleActive(user: UserEntry) {
		await apiFetch(`/api/admin/users/${user.id}/status`, {
			method: "PUT",
			body: JSON.stringify({ active: !user.active }),
		});
		load();
	}

	async function createPractitioner(user: UserEntry) {
		await apiFetch(`/api/admin/users/${user.id}/practitioner`, {
			method: "POST",
			body: JSON.stringify({}),
		});
		load();
	}

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-6 animate-spin text-text-secondary" />
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-4xl space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Users</h1>
				<span className="text-sm text-text-secondary">
					{users.length} user{users.length !== 1 ? "s" : ""}
				</span>
			</div>

			<div className="space-y-2">
				{users.map((user) => {
					const isPractitionerRole = user.roles.includes("practitioner");
					const hasPractitioner = !!user.practitionerId;

					return (
						<Card key={user.id} className="!py-3">
							<CardContent className="flex items-center justify-between">
								<div className="flex items-center gap-3">
									<div className="flex flex-col">
										<span className="font-medium">
											{user.firstName || user.lastName
												? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim()
												: user.username}
										</span>
										<span className="text-sm text-text-tertiary">
											{user.email}
										</span>
									</div>
									<div className="flex gap-1">
										{user.roles.map((role) => (
											<Badge
												key={role}
												variant={
													role === "admin"
														? "default"
														: role === "practitioner"
															? "outline"
															: "secondary"
												}
											>
												{role}
											</Badge>
										))}
									</div>
									{!user.active && (
										<Badge variant="destructive">Inactive</Badge>
									)}
									{hasPractitioner && (
										<Badge variant="secondary">
											{user.assignedPatients} patient
											{user.assignedPatients !== 1 ? "s" : ""}
										</Badge>
									)}
								</div>
								<div className="flex items-center gap-1">
									{isPractitionerRole && !hasPractitioner && (
										<Button
											variant="ghost"
											size="small"
											onClick={() => createPractitioner(user)}
											title="Create Practitioner resource"
										>
											<Stethoscope className="size-3.5" />
										</Button>
									)}
									{hasPractitioner && (
										<Button
											variant="ghost"
											size="small"
											onClick={() => setAssignDialogUser(user)}
											title="Assign patients"
										>
											<UserPlus className="size-3.5" />
										</Button>
									)}
									<Button
										variant="ghost"
										size="small"
										onClick={() => setRolesDialogUser(user)}
										title="Manage roles"
									>
										<Shield className="size-3.5" />
									</Button>
									<Button
										variant="ghost"
										size="small"
										danger={user.active}
										onClick={() => toggleActive(user)}
										title={user.active ? "Deactivate" : "Activate"}
									>
										{user.active ? (
											<UserX className="size-3.5" />
										) : (
											<ShieldCheck className="size-3.5" />
										)}
									</Button>
								</div>
							</CardContent>
						</Card>
					);
				})}
			</div>

			{rolesDialogUser && (
				<RolesDialog
					user={rolesDialogUser}
					onClose={() => setRolesDialogUser(null)}
					onSaved={load}
				/>
			)}

			{assignDialogUser && (
				<AssignPatientsDialog
					user={assignDialogUser}
					onClose={() => setAssignDialogUser(null)}
					onSaved={load}
				/>
			)}
		</div>
	);
}

// ---- Roles Dialog ----

function RolesDialog({
	user,
	onClose,
	onSaved,
}: {
	user: UserEntry;
	onClose: () => void;
	onSaved: () => void;
}) {
	const [roles, setRoles] = useState<Set<string>>(new Set(user.roles));
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const allRoles = [
		{
			value: "patient",
			label: "Patient",
			description: "Access own health records",
		},
		{
			value: "practitioner",
			label: "Practitioner",
			description: "View assigned patients and respond to consultations",
		},
		{
			value: "admin",
			label: "Admin",
			description: "Full system access including user management",
		},
	];

	function toggleRole(role: string) {
		const next = new Set(roles);
		if (next.has(role)) next.delete(role);
		else next.add(role);
		setRoles(next);
	}

	async function handleSave() {
		setSaving(true);
		setError(null);
		const res = await apiFetch(`/api/admin/users/${user.id}/roles`, {
			method: "PUT",
			body: JSON.stringify({ roles: [...roles] }),
		});
		setSaving(false);
		if (res.ok) {
			onClose();
			onSaved();
		} else {
			const data = (await res.json()) as { error?: string };
			setError(data.error ?? "Failed to update roles");
		}
	}

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Manage Roles — {user.username}</DialogTitle>
				</DialogHeader>
				{error && (
					<div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
						{error}
					</div>
				)}
				<div className="space-y-3 py-4">
					{allRoles.map((role) => (
						<div key={role.value} className="flex items-start gap-3">
							<Checkbox
								id={`role-${role.value}`}
								checked={roles.has(role.value)}
								onCheckedChange={() => toggleRole(role.value)}
							/>
							<div>
								<Label htmlFor={`role-${role.value}`}>{role.label}</Label>
								<p className="text-sm text-text-tertiary">{role.description}</p>
							</div>
						</div>
					))}
				</div>
				<DialogFooter>
					<Button variant="secondary" onClick={onClose}>
						Cancel
					</Button>
					<Button onClick={handleSave} disabled={saving || roles.size === 0}>
						{saving && <Loader2 className="size-4 animate-spin" />}
						Save Roles
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

// ---- Assign Patients Dialog ----

function AssignPatientsDialog({
	user,
	onClose,
	onSaved,
}: {
	user: UserEntry;
	onClose: () => void;
	onSaved: () => void;
}) {
	const [patientId, setPatientId] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [allPatients, setAllPatients] = useState<
		Array<{ id: string; name: string }>
	>([]);
	const [loadingPatients, setLoadingPatients] = useState(true);

	useEffect(() => {
		apiFetch("/api/admin/all-patients")
			.then((r) => r.json())
			.then((data: Array<{ id: string; name: string }>) => {
				setAllPatients(data);
				setLoadingPatients(false);
			})
			.catch(() => setLoadingPatients(false));
	}, []);

	async function handleAssign() {
		if (!patientId.trim()) return;
		setSaving(true);
		setError(null);
		const res = await apiFetch(
			`/api/admin/practitioners/${user.practitionerId}/patients`,
			{
				method: "POST",
				body: JSON.stringify({ patientId: patientId.trim() }),
			},
		);
		if (res.ok) {
			setPatientId("");
			onSaved();
			onClose();
		} else {
			const data = (await res.json()) as { error?: string };
			setError(data.error ?? "Failed to assign");
		}
		setSaving(false);
	}

	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Assign Patient — {user.username}</DialogTitle>
				</DialogHeader>
				<div className="space-y-4 py-4">
					{error && (
						<div className="rounded-md bg-red-50 p-3 text-sm text-red-700">
							{error}
						</div>
					)}
					<div className="space-y-2">
						<Label>Patient ID</Label>
						<Input
							value={patientId}
							onChange={(e) => setPatientId(e.target.value)}
							placeholder="Paste patient ID"
						/>
					</div>
					{loadingPatients ? (
						<Loader2 className="size-4 animate-spin text-text-secondary" />
					) : allPatients.length > 0 ? (
						<div className="space-y-1">
							<Label>Or select a patient:</Label>
							<div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
								{allPatients.map((p) => (
									<button
										type="button"
										key={p.id}
										className={`w-full rounded px-2 py-1.5 text-left text-sm transition-colors ${
											patientId === p.id
												? "bg-bg-link text-text-primary_on-brand"
												: "hover:bg-bg-secondary"
										}`}
										onClick={() => setPatientId(p.id)}
									>
										<span className="font-medium">{p.name}</span>
										<span className="ml-2 text-xs text-text-tertiary">
											{p.id.slice(0, 8)}...
										</span>
									</button>
								))}
							</div>
						</div>
					) : null}
				</div>
				<DialogFooter>
					<Button variant="secondary" onClick={onClose}>
						Cancel
					</Button>
					<Button onClick={handleAssign} disabled={saving || !patientId.trim()}>
						{saving && <Loader2 className="size-4 animate-spin" />}
						Assign
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
