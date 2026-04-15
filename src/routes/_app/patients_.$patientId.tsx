import {
	Avatar,
	AvatarFallback,
	Badge,
	Button,
	Card,
	CardContent,
	DatePickerInput,
	Input,
	Label,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@health-samurai/react-components";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
	Activity,
	ArrowLeft,
	Cpu,
	HeartPulse,
	Hospital,
	Loader2,
	Pill,
	Scissors,
	ShieldAlert,
	Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
	type Allergy,
	type ConsultationEntry,
	ConsultationsSection,
	CopilotSection,
	type DocumentEntry,
	DocumentsSection,
	HealthSection,
	type Medication,
	type Problem,
	ReadOnlySection,
	SummarySection,
} from "../../components/patient-chart";
import type { Patient } from "../../fhir-types/hl7-fhir-r4-core/Patient";
import { apiFetch } from "../../lib/auth";
import {
	getAge,
	getDisplayName,
	getInitials,
	getPhone,
	statusVariant,
} from "../../lib/patient-utils";

export const Route = createFileRoute("/_app/patients_/$patientId")({
	validateSearch: (search: Record<string, unknown>) => ({
		from: (search.from as string) ?? "",
	}),
	component: PatientChartPage,
});

function PatientChartPage() {
	const { patientId } = Route.useParams();
	const { from } = Route.useSearch();
	const navigate = useNavigate();
	const backTo =
		from === "practitioner" ? "/practitioner/patients" : "/patients";
	const [patient, setPatient] = useState<Patient | null>(null);
	const [problems, setProblems] = useState<Problem[]>([]);
	const [medications, setMedications] = useState<Medication[]>([]);
	const [allergies, setAllergies] = useState<Allergy[]>([]);
	const [socialHistory, setSocialHistory] = useState<Record<string, unknown>[]>(
		[],
	);
	const [surgicalHistory, setSurgicalHistory] = useState<
		Record<string, unknown>[]
	>([]);
	const [hospitalizations, setHospitalizations] = useState<
		Record<string, unknown>[]
	>([]);
	const [devices, setDevices] = useState<Record<string, unknown>[]>([]);
	const [familyHistory, setFamilyHistory] = useState<Record<string, unknown>[]>(
		[],
	);
	const [documents, setDocuments] = useState<DocumentEntry[]>([]);
	const [consultations, setConsultations] = useState<ConsultationEntry[]>([]);
	const [loading, setLoading] = useState(true);

	const loadAll = useCallback(() => {
		Promise.all([
			apiFetch(`/api/patients/${patientId}`).then((r) => r.json()),
			apiFetch(`/api/patients/${patientId}/problems`).then((r) => r.json()),
			apiFetch(`/api/patients/${patientId}/medications`).then((r) => r.json()),
			apiFetch(`/api/patients/${patientId}/allergies`).then((r) => r.json()),
			apiFetch(`/api/patients/${patientId}/social-history`).then((r) =>
				r.json(),
			),
			apiFetch(`/api/patients/${patientId}/surgical-history`).then((r) =>
				r.json(),
			),
			apiFetch(`/api/patients/${patientId}/hospitalizations`).then((r) =>
				r.json(),
			),
			apiFetch(`/api/patients/${patientId}/devices`).then((r) => r.json()),
			apiFetch(`/api/patients/${patientId}/family-history`).then((r) =>
				r.json(),
			),
			apiFetch(`/api/patients/${patientId}/documents`).then((r) => r.json()),
			apiFetch(`/api/patients/${patientId}/consultations`).then((r) =>
				r.json(),
			),
		]).then(
			([
				p,
				probs,
				meds,
				allgs,
				social,
				surgical,
				hosp,
				devs,
				family,
				docs,
				consults,
			]) => {
				setPatient(p as Patient);
				setProblems(Array.isArray(probs) ? probs : []);
				setMedications(Array.isArray(meds) ? meds : []);
				setAllergies(Array.isArray(allgs) ? allgs : []);
				setSocialHistory(Array.isArray(social) ? social : []);
				setSurgicalHistory(Array.isArray(surgical) ? surgical : []);
				setHospitalizations(Array.isArray(hosp) ? hosp : []);
				setDevices(Array.isArray(devs) ? devs : []);
				setFamilyHistory(Array.isArray(family) ? family : []);
				setDocuments(Array.isArray(docs) ? docs : []);
				setConsultations(Array.isArray(consults) ? consults : []);
				setLoading(false);
			},
		);
	}, [patientId]);

	useEffect(() => {
		loadAll();
	}, [loadAll]);

	// Poll for document processing updates
	const hasProcessing = documents.some(
		(d) => d.status === "pending" || d.status === "processing",
	);
	useEffect(() => {
		if (!hasProcessing) return;
		const interval = setInterval(() => {
			apiFetch(`/api/patients/${patientId}/documents`)
				.then((r) => r.json())
				.then((docs: unknown) => setDocuments(Array.isArray(docs) ? docs : []));
		}, 3000);
		return () => clearInterval(interval);
	}, [hasProcessing, patientId]);

	if (loading || !patient) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-6 animate-spin text-text-secondary" />
			</div>
		);
	}

	const age = getAge(patient.birthDate);
	const phone = getPhone(patient);

	return (
		<div className="mx-auto max-w-4xl space-y-6">
			{/* Patient Info Card */}
			<Card>
				<CardContent className="flex items-center gap-4">
					<Link
						to={backTo}
						className="text-text-secondary hover:text-text-primary"
					>
						<ArrowLeft className="size-5" />
					</Link>
					<Avatar className="size-12">
						<AvatarFallback className="text-lg">
							{getInitials(patient)}
						</AvatarFallback>
					</Avatar>
					<div className="flex-1">
						<div className="flex items-center gap-3">
							<h1 className="text-xl font-semibold">
								{getDisplayName(patient)}
							</h1>
							{patient.gender && (
								<span className="text-sm capitalize text-text-secondary">
									{patient.gender}
								</span>
							)}
							{age && (
								<span className="text-sm text-text-secondary">{age} years</span>
							)}
						</div>
						<div className="flex items-center gap-3 text-sm text-text-tertiary">
							{patient.birthDate && <span>DOB: {patient.birthDate}</span>}
							{phone && <span>Phone: {phone}</span>}
						</div>
					</div>
					<div className="flex gap-2">
						<Button
							variant="secondary"
							size="small"
							onClick={() =>
								navigate({
									to: "/intake-form",
									search: { patientId },
								})
							}
						>
							Edit Info
						</Button>
						<Button
							variant="secondary"
							size="small"
							onClick={() =>
								navigate({
									to: "/medical-history",
									search: { patientId },
								})
							}
						>
							Medical History
						</Button>
					</div>
				</CardContent>
			</Card>

			<Tabs defaultValue="summary" variant="secondary">
				<TabsList>
					<TabsTrigger value="summary">Summary</TabsTrigger>
					<TabsTrigger value="health-record">Health Record</TabsTrigger>
					<TabsTrigger value="documents">Documents</TabsTrigger>
					<TabsTrigger value="consultations">Consultations</TabsTrigger>
					<TabsTrigger value="copilot">Copilot</TabsTrigger>
				</TabsList>

				<TabsContent value="summary" className="space-y-6 pt-4">
					<SummarySection patientId={patientId} />
				</TabsContent>

				<TabsContent value="copilot" className="pt-4">
					<CopilotSection patientId={patientId} />
				</TabsContent>

				<TabsContent value="documents" className="space-y-6 pt-4">
					<DocumentsSection
						patientId={patientId}
						documents={documents}
						onChanged={loadAll}
					/>
				</TabsContent>

				<TabsContent value="consultations" className="space-y-6 pt-4">
					<ConsultationsSection
						patientId={patientId}
						consultations={consultations}
						onChanged={loadAll}
					/>
				</TabsContent>

				<TabsContent value="health-record" className="space-y-6 pt-4">
					{/* Problems */}
					<HealthSection
						title="Chronic Diagnoses"
						icon={<HeartPulse className="size-5 text-text-brand-primary" />}
						items={problems}
						patientId={patientId}
						resource="problems"
						onChanged={loadAll}
						renderItem={(item) => {
							const status =
								item.clinicalStatus?.coding?.[0]?.code ?? "unknown";
							return (
								<>
									<span className="font-medium">
										{item.code?.text ?? "Unknown"}
									</span>
									<Badge variant={statusVariant(status)}>{status}</Badge>
									{item.onsetDateTime && (
										<span className="text-sm text-text-tertiary">
											{item.onsetDateTime}
										</span>
									)}
								</>
							);
						}}
						dialogFields={(display, setDisplay, extra, setExtra) => (
							<>
								<div className="space-y-2">
									<Label>Condition Name</Label>
									<Input
										value={display}
										onChange={(e) => setDisplay(e.target.value)}
										placeholder="e.g. Hypertension"
									/>
								</div>
								<div className="space-y-2">
									<Label>Status</Label>
									<Select
										value={extra.clinicalStatus ?? "active"}
										onValueChange={(v) =>
											setExtra({ ...extra, clinicalStatus: v })
										}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="active">Active</SelectItem>
											<SelectItem value="inactive">Inactive</SelectItem>
											<SelectItem value="resolved">Resolved</SelectItem>
											<SelectItem value="remission">Remission</SelectItem>
										</SelectContent>
									</Select>
								</div>
								<div className="space-y-2">
									<Label>Onset Date</Label>
									<DatePickerInput
										value={extra.onsetDate ?? ""}
										onChange={(v) => setExtra({ ...extra, onsetDate: v })}
										placeholder="dd.mm.yyyy"
									/>
								</div>
							</>
						)}
						getDisplay={(item) => item.code?.text ?? ""}
						getExtra={(item) => {
							const od = item.onsetDateTime ?? "";
							const parts = od.split("-");
							const displayDate =
								parts.length === 3 && parts[0]?.length === 4
									? `${parts[2]}.${parts[1]}.${parts[0]}`
									: od;
							return {
								clinicalStatus:
									item.clinicalStatus?.coding?.[0]?.code ?? "active",
								onsetDate: displayDate,
							};
						}}
						buildBody={(display, extra) => ({
							display,
							clinicalStatus: extra.clinicalStatus,
							onsetDate: extra.onsetDate,
						})}
					/>

					{/* Medications */}
					<HealthSection
						title="Medications"
						icon={<Pill className="size-5 text-text-brand-primary" />}
						items={medications}
						patientId={patientId}
						resource="medications"
						onChanged={loadAll}
						renderItem={(item) => {
							const status = item.status ?? "unknown";
							return (
								<>
									<span className="font-medium">
										{item.medicationCodeableConcept?.text ?? "Unknown"}
									</span>
									<Badge variant={statusVariant(status)}>{status}</Badge>
									{item.dosage?.[0]?.text && (
										<span className="text-sm text-text-tertiary">
											{item.dosage[0].text}
										</span>
									)}
								</>
							);
						}}
						dialogFields={(display, setDisplay, extra, setExtra) => (
							<>
								<div className="space-y-2">
									<Label>Medication Name</Label>
									<Input
										value={display}
										onChange={(e) => setDisplay(e.target.value)}
										placeholder="e.g. Lisinopril"
									/>
								</div>
								<div className="space-y-2">
									<Label>Dosage</Label>
									<Input
										value={extra.dosage ?? ""}
										onChange={(e) =>
											setExtra({ ...extra, dosage: e.target.value })
										}
										placeholder="e.g. 10mg once daily"
									/>
								</div>
								<div className="space-y-2">
									<Label>Status</Label>
									<Select
										value={extra.status ?? "active"}
										onValueChange={(v) => setExtra({ ...extra, status: v })}
									>
										<SelectTrigger>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="active">Active</SelectItem>
											<SelectItem value="completed">Completed</SelectItem>
											<SelectItem value="stopped">Stopped</SelectItem>
											<SelectItem value="on-hold">On Hold</SelectItem>
										</SelectContent>
									</Select>
								</div>
							</>
						)}
						getDisplay={(item) => item.medicationCodeableConcept?.text ?? ""}
						getExtra={(item) => ({
							dosage: item.dosage?.[0]?.text ?? "",
							status: item.status ?? "active",
						})}
						buildBody={(display, extra) => ({
							display,
							dosage: extra.dosage,
							status: extra.status,
						})}
					/>

					{/* Allergies */}
					<HealthSection
						title="Allergies"
						icon={<ShieldAlert className="size-5 text-text-brand-primary" />}
						items={allergies}
						patientId={patientId}
						resource="allergies"
						onChanged={loadAll}
						renderItem={(item) => {
							const status =
								item.clinicalStatus?.coding?.[0]?.code ?? "unknown";
							const severity = item.reaction?.[0]?.severity;
							return (
								<>
									<span className="font-medium">
										{item.code?.text ?? "Unknown"}
									</span>
									<Badge variant={statusVariant(status)}>{status}</Badge>
									{severity && (
										<Badge variant={statusVariant(severity)}>{severity}</Badge>
									)}
									{item.reaction?.[0]?.manifestation?.[0]?.text && (
										<span className="text-sm text-text-tertiary">
											{item.reaction[0].manifestation[0].text}
										</span>
									)}
								</>
							);
						}}
						dialogFields={(display, setDisplay, extra, setExtra) => (
							<>
								<div className="space-y-2">
									<Label>Allergen</Label>
									<Input
										value={display}
										onChange={(e) => setDisplay(e.target.value)}
										placeholder="e.g. Penicillin"
									/>
								</div>
								<div className="space-y-2">
									<Label>Reaction</Label>
									<Input
										value={extra.reaction ?? ""}
										onChange={(e) =>
											setExtra({ ...extra, reaction: e.target.value })
										}
										placeholder="e.g. Rash, hives"
									/>
								</div>
								<div className="grid grid-cols-2 gap-4">
									<div className="space-y-2">
										<Label>Severity</Label>
										<Select
											value={extra.severity ?? ""}
											onValueChange={(v) => setExtra({ ...extra, severity: v })}
										>
											<SelectTrigger>
												<SelectValue placeholder="Select" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="mild">Mild</SelectItem>
												<SelectItem value="moderate">Moderate</SelectItem>
												<SelectItem value="severe">Severe</SelectItem>
											</SelectContent>
										</Select>
									</div>
									<div className="space-y-2">
										<Label>Status</Label>
										<Select
											value={extra.clinicalStatus ?? "active"}
											onValueChange={(v) =>
												setExtra({ ...extra, clinicalStatus: v })
											}
										>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="active">Active</SelectItem>
												<SelectItem value="inactive">Inactive</SelectItem>
												<SelectItem value="resolved">Resolved</SelectItem>
											</SelectContent>
										</Select>
									</div>
								</div>
							</>
						)}
						getDisplay={(item) => item.code?.text ?? ""}
						getExtra={(item) => ({
							reaction: item.reaction?.[0]?.manifestation?.[0]?.text ?? "",
							severity: item.reaction?.[0]?.severity ?? "",
							clinicalStatus:
								item.clinicalStatus?.coding?.[0]?.code ?? "active",
						})}
						buildBody={(display, extra) => ({
							display,
							reaction: extra.reaction,
							severity: extra.severity,
							clinicalStatus: extra.clinicalStatus,
						})}
					/>

					{/* Social History */}
					<ReadOnlySection
						title="Social History"
						icon={<Activity className="size-5 text-text-brand-primary" />}
						items={socialHistory}
						renderItem={(item) => {
							const code =
								((item.code as Record<string, unknown>)?.text as string) ??
								(
									(item.code as Record<string, unknown>)?.coding as Array<
										Record<string, string>
									>
								)?.[0]?.display ??
								"Unknown";
							const value =
								(item.valueString as string) ??
								((item.valueCodeableConcept as Record<string, unknown>)
									?.text as string) ??
								(
									(item.valueCodeableConcept as Record<string, unknown>)
										?.coding as Array<Record<string, string>>
								)?.[0]?.display ??
								"";
							return (
								<>
									<span className="font-medium">{code}</span>
									{value && (
										<span className="text-sm text-text-secondary">{value}</span>
									)}
								</>
							);
						}}
					/>

					{/* Surgical History */}
					<ReadOnlySection
						title="Surgical History"
						icon={<Scissors className="size-5 text-text-brand-primary" />}
						items={surgicalHistory}
						renderItem={(item) => {
							const name =
								((item.code as Record<string, unknown>)?.text as string) ??
								"Unknown";
							const date =
								(item.performedDateTime as string) ??
								(item.performedString as string) ??
								"";
							return (
								<>
									<span className="font-medium">{name}</span>
									{date && (
										<span className="text-sm text-text-tertiary">{date}</span>
									)}
								</>
							);
						}}
					/>

					{/* Hospitalizations */}
					<ReadOnlySection
						title="Hospitalizations"
						icon={<Hospital className="size-5 text-text-brand-primary" />}
						items={hospitalizations}
						renderItem={(item) => {
							const reason =
								((item.reasonCode as Array<Record<string, unknown>>)?.[0]
									?.text as string) ?? "Hospitalization";
							const period = item.period as Record<string, string> | undefined;
							const date = period?.start ?? "";
							return (
								<>
									<span className="font-medium">{reason}</span>
									{date && (
										<span className="text-sm text-text-tertiary">{date}</span>
									)}
								</>
							);
						}}
					/>

					{/* Devices */}
					<ReadOnlySection
						title="Implanted Devices"
						icon={<Cpu className="size-5 text-text-brand-primary" />}
						items={devices}
						renderItem={(item) => {
							const name =
								((item.type as Record<string, unknown>)?.text as string) ??
								(
									(item.type as Record<string, unknown>)?.coding as Array<
										Record<string, string>
									>
								)?.[0]?.display ??
								"Unknown device";
							return <span className="font-medium">{name}</span>;
						}}
					/>

					{/* Family History */}
					<ReadOnlySection
						title="Family History"
						icon={<Users className="size-5 text-text-brand-primary" />}
						items={familyHistory}
						renderItem={(item) => {
							const relationship =
								(
									(item.relationship as Record<string, unknown>)
										?.coding as Array<Record<string, string>>
								)?.[0]?.display ?? "Relative";
							const conditions =
								(item.condition as Array<Record<string, unknown>>) ?? [];
							const conditionText = conditions
								.map(
									(c) =>
										((c.code as Record<string, unknown>)?.text as string) ??
										(
											(c.code as Record<string, unknown>)?.coding as Array<
												Record<string, string>
											>
										)?.[0]?.display ??
										"",
								)
								.filter(Boolean)
								.join(", ");
							return (
								<>
									<Badge variant="outline">{relationship}</Badge>
									<span className="font-medium">
										{conditionText || "No conditions noted"}
									</span>
								</>
							);
						}}
					/>
				</TabsContent>
			</Tabs>
		</div>
	);
}
