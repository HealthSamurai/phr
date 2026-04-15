import {
	Button,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	DatePickerInput,
	Input,
	Label,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@health-samurai/react-components";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Plus, Save } from "lucide-react";
import { useEffect, useState } from "react";
import type { Patient } from "../../fhir-types/hl7-fhir-r4-core/Patient";
import { type AuthUser, apiFetch, fetchAuthUser } from "../../lib/auth";

export const Route = createFileRoute("/_app/profile")({
	component: ProfilePage,
});

function getField(patient: Patient | null, field: string): string {
	if (!patient) return "";
	switch (field) {
		case "givenName":
			return patient.name?.[0]?.given?.[0] ?? "";
		case "familyName":
			return patient.name?.[0]?.family ?? "";
		case "gender":
			return patient.gender ?? "";
		case "birthDate": {
			// Convert yyyy-mm-dd → dd.mm.yyyy for DatePickerInput
			const bd = patient.birthDate ?? "";
			const parts = bd.split("-");
			if (parts.length === 3 && parts[0]?.length === 4) {
				return `${parts[2]}.${parts[1]}.${parts[0]}`;
			}
			return bd;
		}
		case "phone":
			return patient.telecom?.find((t) => t.system === "phone")?.value ?? "";
		case "email":
			return patient.telecom?.find((t) => t.system === "email")?.value ?? "";
		default:
			return "";
	}
}

function ProfilePage() {
	const [user, setUser] = useState<AuthUser | null>(null);
	const [patient, setPatient] = useState<Patient | null>(null);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [isNew, setIsNew] = useState(false);

	const [givenName, setGivenName] = useState("");
	const [familyName, setFamilyName] = useState("");
	const [gender, setGender] = useState("");
	const [birthDate, setBirthDate] = useState("");
	const [phone, setPhone] = useState("");
	const [email, setEmail] = useState("");

	const isPatientRole = user?.roles?.includes("patient");

	useEffect(() => {
		fetchAuthUser().then((u) => {
			setUser(u);
			if (!u?.roles?.includes("patient")) {
				// Non-patient user — no patient data to load
				setLoading(false);
				return;
			}
			apiFetch("/api/patients")
				.then((res) => res.json())
				.then(
					(data: {
						patients: Array<{ patient: Patient }>;
						primaryId: string | null;
					}) => {
						if (data.patients.length > 0) {
							const entry =
								data.patients.find((e) => e.patient.id === data.primaryId) ??
								data.patients[0];
							const primary = entry?.patient;
							if (primary) {
								setPatient(primary);
								setGivenName(getField(primary, "givenName"));
								setFamilyName(getField(primary, "familyName"));
								setGender(getField(primary, "gender"));
								setBirthDate(getField(primary, "birthDate"));
								setPhone(getField(primary, "phone"));
								setEmail(getField(primary, "email"));
							}
						} else {
							setIsNew(true);
						}
						setLoading(false);
					},
				);
		});
	}, []);

	async function handleSave() {
		setSaving(true);
		// Convert dd.mm.yyyy → yyyy-mm-dd for FHIR
		let fhirBirthDate = birthDate;
		const dotParts = birthDate.split(".");
		if (dotParts.length === 3 && dotParts[0]?.length === 2) {
			fhirBirthDate = `${dotParts[2]}-${dotParts[1]}-${dotParts[0]}`;
		}
		const body = {
			givenName,
			familyName,
			gender,
			birthDate: fhirBirthDate,
			phone,
			email,
		};

		if (isNew || !patient) {
			const res = await apiFetch("/api/patients", {
				method: "POST",
				body: JSON.stringify(body),
			});
			if (res.ok) {
				const created: Patient = await res.json();
				setPatient(created);
				setIsNew(false);
			}
		} else {
			const res = await apiFetch(`/api/patients/${patient.id}`, {
				method: "PUT",
				body: JSON.stringify(body),
			});
			if (res.ok) {
				const updated: Patient = await res.json();
				setPatient(updated);
			}
		}
		setSaving(false);
	}

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-6 animate-spin text-text-secondary" />
			</div>
		);
	}

	if (!isPatientRole) {
		return (
			<div className="mx-auto max-w-2xl space-y-6">
				<h1 className="text-2xl font-semibold">Profile</h1>
				<Card>
					<CardHeader>
						<CardTitle>Account Information</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="space-y-3">
							<div className="flex justify-between">
								<span className="text-text-secondary">Email</span>
								<span>{user?.email}</span>
							</div>
							<div className="flex justify-between">
								<span className="text-text-secondary">Username</span>
								<span>{user?.username}</span>
							</div>
							<div className="flex justify-between">
								<span className="text-text-secondary">Roles</span>
								<span>{user?.roles?.join(", ")}</span>
							</div>
						</div>
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-semibold">
					{isNew ? "Create Profile" : "Patient Profile"}
				</h1>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Personal Information</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="givenName">First Name</Label>
							<Input
								id="givenName"
								value={givenName}
								onChange={(e) => setGivenName(e.target.value)}
								placeholder="John"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="familyName">Last Name</Label>
							<Input
								id="familyName"
								value={familyName}
								onChange={(e) => setFamilyName(e.target.value)}
								placeholder="Doe"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="birthDate">Date of Birth</Label>
							<DatePickerInput
								value={birthDate}
								onChange={setBirthDate}
								placeholder="dd.mm.yyyy"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="gender">Gender</Label>
							<Select value={gender} onValueChange={setGender}>
								<SelectTrigger id="gender">
									<SelectValue placeholder="Select gender" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="male">Male</SelectItem>
									<SelectItem value="female">Female</SelectItem>
									<SelectItem value="other">Other</SelectItem>
									<SelectItem value="unknown">Unknown</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Contact Information</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="phone">Phone</Label>
							<Input
								id="phone"
								value={phone}
								onChange={(e) => setPhone(e.target.value)}
								placeholder="+1 (555) 000-0000"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="email">Email</Label>
							<Input
								id="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="john@example.com"
							/>
						</div>
					</div>
				</CardContent>
			</Card>

			<div className="flex justify-end">
				<Button
					onClick={handleSave}
					disabled={saving || !givenName || !familyName}
				>
					{saving ? (
						<Loader2 className="size-4 animate-spin" />
					) : isNew ? (
						<Plus className="size-4" />
					) : (
						<Save className="size-4" />
					)}
					{isNew ? "Create Profile" : "Save Changes"}
				</Button>
			</div>
		</div>
	);
}
