import {
	Badge,
	Button,
	Card,
	CardContent,
	DatePickerInput,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Input,
	Label,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@health-samurai/react-components";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { Patient } from "../../fhir-types/hl7-fhir-r4-core/Patient";
import { apiFetch } from "../../lib/auth";
import { getAge, getDisplayName } from "../../lib/patient-utils";

export const Route = createFileRoute("/_app/patients")({
	component: PatientsPage,
});

type RelationshipType = "self" | "family" | "caregiver" | "guardian";

interface PatientEntry {
	patient: Patient;
	isPrimary: boolean;
	relationship: RelationshipType;
}

function PatientsPage() {
	const [entries, setEntries] = useState<PatientEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<PatientEntry | null>(null);

	const load = useCallback(() => {
		apiFetch("/api/patients")
			.then((r) => r.json())
			.then((data: { patients: PatientEntry[] }) => {
				setEntries(data.patients);
				setLoading(false);
			});
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function handleSetPrimary(id: string) {
		await apiFetch(`/api/patients/${id}/primary`, { method: "PUT" });
		load();
	}

	async function handleUnlink(id: string) {
		await apiFetch(`/api/patients/${id}/link`, { method: "DELETE" });
		load();
	}

	const navigate = useNavigate();

	function openEdit(entry: PatientEntry) {
		setEditing(entry);
		setDialogOpen(true);
	}

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-6 animate-spin text-text-secondary" />
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Patients</h1>
				<Button
					onClick={() =>
						navigate({ to: "/intake-form", search: { patientId: "new" } })
					}
				>
					<Plus className="size-4" /> Add Patient
				</Button>
			</div>

			{entries.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center text-text-secondary">
						<p className="mb-4">
							No patients yet. Create your first patient profile.
						</p>
						<Button
							onClick={() =>
								navigate({ to: "/intake-form", search: { patientId: "new" } })
							}
						>
							<Plus className="size-4" /> Add Patient
						</Button>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{entries.map(({ patient, isPrimary, relationship }) => {
						const id = patient.id ?? "";
						const age = getAge(patient.birthDate);
						return (
							<Card
								key={id}
								className="!py-3 cursor-pointer transition-colors hover:border-border-primary_hover"
								onClick={() =>
									navigate({
										to: "/patients/$patientId",
										params: { patientId: id },
									})
								}
							>
								<CardContent className="flex items-center justify-between">
									<div className="flex items-center gap-3">
										<span className="font-medium">
											{getDisplayName(patient)}
										</span>
										{isPrimary && <Badge variant="default">Primary</Badge>}
										<Badge variant="outline">{relationship}</Badge>
										{patient.gender && (
											<span className="text-sm text-text-secondary capitalize">
												{patient.gender}
											</span>
										)}
										{age && (
											<span className="text-sm text-text-secondary">{age}</span>
										)}
										{patient.birthDate && (
											<span className="text-sm text-text-tertiary">
												{patient.birthDate}
											</span>
										)}
									</div>
									<div
										role="toolbar"
										className="flex gap-1"
										onClick={(e) => e.stopPropagation()}
										onKeyDown={(e) => e.key === "Enter" && e.stopPropagation()}
									>
										{!isPrimary && (
											<Button
												variant="ghost"
												size="small"
												onClick={() => handleSetPrimary(id)}
												title="Set as primary"
											>
												<Star className="size-3.5" />
											</Button>
										)}
										<Button
											variant="ghost"
											size="small"
											onClick={() =>
												openEdit({ patient, isPrimary, relationship })
											}
										>
											<Pencil className="size-3.5" />
										</Button>
										<Button
											variant="ghost"
											size="small"
											danger
											onClick={() => handleUnlink(id)}
											title="Remove patient"
										>
											<Trash2 className="size-3.5" />
										</Button>
									</div>
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}

			<PatientFormDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				editing={editing}
				onSaved={load}
			/>
		</div>
	);
}

function PatientFormDialog({
	open,
	onOpenChange,
	editing,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	editing: PatientEntry | null;
	onSaved: () => void;
}) {
	const [givenName, setGivenName] = useState("");
	const [familyName, setFamilyName] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [gender, setGender] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");
	const [relationship, setRelationship] = useState<RelationshipType>("self");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (open) {
			const p = editing?.patient;
			setGivenName(p?.name?.[0]?.given?.[0] ?? "");
			setFamilyName(p?.name?.[0]?.family ?? "");
			const bd = p?.birthDate ?? "";
			const parts = bd.split("-");
			setBirthDate(
				parts.length === 3 && parts[0]?.length === 4
					? `${parts[2]}.${parts[1]}.${parts[0]}`
					: bd,
			);
			setGender(p?.gender ?? "");
			setPhone(p?.telecom?.find((t) => t.system === "phone")?.value ?? "");
			setEmail(p?.telecom?.find((t) => t.system === "email")?.value ?? "");
			setRelationship(editing?.relationship ?? "self");
		}
	}, [open, editing]);

	async function handleSave() {
		setSaving(true);
		const body = {
			givenName,
			familyName,
			birthDate,
			gender,
			phone,
			email,
			relationship,
		};

		if (editing?.patient.id) {
			await apiFetch(`/api/patients/${editing.patient.id}`, {
				method: "PUT",
				body: JSON.stringify(body),
			});
		} else {
			await apiFetch("/api/patients", {
				method: "POST",
				body: JSON.stringify(body),
			});
		}
		setSaving(false);
		onOpenChange(false);
		onSaved();
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{editing ? "Edit Patient" : "Add Patient"}</DialogTitle>
				</DialogHeader>
				<div className="grid gap-4 py-4">
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>First Name</Label>
							<Input
								value={givenName}
								onChange={(e) => setGivenName(e.target.value)}
								placeholder="John"
							/>
						</div>
						<div className="space-y-2">
							<Label>Last Name</Label>
							<Input
								value={familyName}
								onChange={(e) => setFamilyName(e.target.value)}
								placeholder="Doe"
							/>
						</div>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Date of Birth</Label>
							<DatePickerInput
								value={birthDate}
								onChange={setBirthDate}
								placeholder="dd.mm.yyyy"
							/>
						</div>
						<div className="space-y-2">
							<Label>Gender</Label>
							<Select value={gender} onValueChange={setGender}>
								<SelectTrigger>
									<SelectValue placeholder="Select" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="male">Male</SelectItem>
									<SelectItem value="female">Female</SelectItem>
									<SelectItem value="other">Other</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Phone</Label>
							<Input
								value={phone}
								onChange={(e) => setPhone(e.target.value)}
								placeholder="+1 (555) 000-0000"
							/>
						</div>
						<div className="space-y-2">
							<Label>Email</Label>
							<Input
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="john@example.com"
							/>
						</div>
					</div>
					<div className="space-y-2">
						<Label>Relationship</Label>
						<Select
							value={relationship}
							onValueChange={(v) => setRelationship(v as RelationshipType)}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="self">Self</SelectItem>
								<SelectItem value="family">Family Member</SelectItem>
								<SelectItem value="caregiver">Caregiver</SelectItem>
								<SelectItem value="guardian">Guardian</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</div>
				<DialogFooter>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button
						onClick={handleSave}
						disabled={saving || !givenName || !familyName}
					>
						{saving && <Loader2 className="size-4 animate-spin" />}
						{editing ? "Save" : "Add Patient"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
