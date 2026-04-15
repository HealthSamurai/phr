import {
	Badge,
	Button,
	Card,
	CardContent,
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
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@health-samurai/react-components";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../lib/auth";
import { statusVariant as statusBadgeVariant } from "../../lib/patient-utils";

export const Route = createFileRoute("/_app/health-record")({
	component: HealthRecordPage,
});

// ---- Shared helpers ----

function getPatientId(): Promise<string | null> {
	return apiFetch("/api/patients")
		.then((r) => r.json())
		.then(
			(d: {
				patients: Array<{ patient: { id?: string } }>;
				primaryId: string | null;
			}) => {
				const entry =
					d.patients.find((e) => e.patient.id === d.primaryId) ?? d.patients[0];
				return entry?.patient.id ?? null;
			},
		);
}

// ---- Types ----

interface Problem {
	id?: string;
	code?: { text?: string };
	clinicalStatus?: { coding?: Array<{ code?: string }> };
	onsetDateTime?: string;
}

interface Medication {
	id?: string;
	medicationCodeableConcept?: { text?: string };
	status?: string;
	dosage?: Array<{ text?: string }>;
	effectiveDateTime?: string;
}

interface Allergy {
	id?: string;
	code?: { text?: string };
	clinicalStatus?: { coding?: Array<{ code?: string }> };
	reaction?: Array<{
		manifestation?: Array<{ text?: string }>;
		severity?: string;
	}>;
	onsetDateTime?: string;
}

// ---- Main page ----

function HealthRecordPage() {
	const [patientId, setPatientId] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		getPatientId().then((id) => {
			setPatientId(id);
			setLoading(false);
		});
	}, []);

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-6 animate-spin text-text-secondary" />
			</div>
		);
	}

	if (!patientId) {
		return (
			<div className="mx-auto max-w-2xl py-12 text-center text-text-secondary">
				<p>Create a patient profile first to manage health records.</p>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<h1 className="text-2xl font-semibold">Health Record</h1>
			<Tabs defaultValue="problems" variant="secondary">
				<TabsList>
					<TabsTrigger value="problems">Problems</TabsTrigger>
					<TabsTrigger value="medications">Medications</TabsTrigger>
					<TabsTrigger value="allergies">Allergies</TabsTrigger>
				</TabsList>
				<TabsContent value="problems" className="pt-4">
					<ProblemsTab patientId={patientId} />
				</TabsContent>
				<TabsContent value="medications" className="pt-4">
					<MedicationsTab patientId={patientId} />
				</TabsContent>
				<TabsContent value="allergies" className="pt-4">
					<AllergiesTab patientId={patientId} />
				</TabsContent>
			</Tabs>
		</div>
	);
}

// ---- Problems ----

function ProblemsTab({ patientId }: { patientId: string }) {
	const [items, setItems] = useState<Problem[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<Problem | null>(null);

	const load = useCallback(() => {
		apiFetch(`/api/patients/${patientId}/problems`)
			.then((r) => r.json())
			.then((data: Problem[]) => {
				setItems(data);
				setLoading(false);
			});
	}, [patientId]);

	useEffect(() => {
		load();
	}, [load]);

	async function handleDelete(id: string) {
		await apiFetch(`/api/patients/${patientId}/problems/${id}`, {
			method: "DELETE",
		});
		load();
	}

	function openCreate() {
		setEditing(null);
		setDialogOpen(true);
	}

	function openEdit(item: Problem) {
		setEditing(item);
		setDialogOpen(true);
	}

	return (
		<>
			<div className="mb-4 flex justify-end">
				<Button onClick={openCreate}>
					<Plus className="size-4" /> Add Problem
				</Button>
			</div>
			{loading ? (
				<Loader2 className="mx-auto size-5 animate-spin text-text-secondary" />
			) : items.length === 0 ? (
				<Card>
					<CardContent className="py-8 text-center text-text-secondary">
						No problems recorded yet.
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{items.map((item) => {
						const status = item.clinicalStatus?.coding?.[0]?.code ?? "unknown";
						return (
							<Card key={item.id} className="!py-3">
								<CardContent className="flex items-center justify-between">
									<div className="flex items-center gap-3">
										<span className="font-medium">
											{item.code?.text ?? "Unknown"}
										</span>
										<Badge variant={statusBadgeVariant(status)}>{status}</Badge>
										{item.onsetDateTime && (
											<span className="text-sm text-text-secondary">
												{item.onsetDateTime}
											</span>
										)}
									</div>
									<div className="flex gap-1">
										<Button
											variant="ghost"
											size="small"
											onClick={() => openEdit(item)}
										>
											<Pencil className="size-3.5" />
										</Button>
										<Button
											variant="ghost"
											size="small"
											danger
											onClick={() => item.id && handleDelete(item.id)}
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
			<ProblemDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				patientId={patientId}
				editing={editing}
				onSaved={load}
			/>
		</>
	);
}

function ProblemDialog({
	open,
	onOpenChange,
	patientId,
	editing,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	patientId: string;
	editing: Problem | null;
	onSaved: () => void;
}) {
	const [display, setDisplay] = useState("");
	const [clinicalStatus, setClinicalStatus] = useState("active");
	const [onsetDate, setOnsetDate] = useState("");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (open) {
			setDisplay(editing?.code?.text ?? "");
			setClinicalStatus(editing?.clinicalStatus?.coding?.[0]?.code ?? "active");
			setOnsetDate(editing?.onsetDateTime ?? "");
		}
	}, [open, editing]);

	async function handleSave() {
		setSaving(true);
		const body = { display, clinicalStatus, onsetDate };
		if (editing?.id) {
			await apiFetch(`/api/patients/${patientId}/problems/${editing.id}`, {
				method: "PUT",
				body: JSON.stringify(body),
			});
		} else {
			await apiFetch(`/api/patients/${patientId}/problems`, {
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
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{editing ? "Edit Problem" : "Add Problem"}</DialogTitle>
				</DialogHeader>
				<div className="grid gap-4 py-4">
					<div className="space-y-2">
						<Label>Problem Name</Label>
						<Input
							value={display}
							onChange={(e) => setDisplay(e.target.value)}
							placeholder="e.g. Hypertension"
						/>
					</div>
					<div className="space-y-2">
						<Label>Status</Label>
						<Select value={clinicalStatus} onValueChange={setClinicalStatus}>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="active">Active</SelectItem>
								<SelectItem value="recurrence">Recurrence</SelectItem>
								<SelectItem value="relapse">Relapse</SelectItem>
								<SelectItem value="inactive">Inactive</SelectItem>
								<SelectItem value="remission">Remission</SelectItem>
								<SelectItem value="resolved">Resolved</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<div className="space-y-2">
						<Label>Onset Date</Label>
						<Input
							value={onsetDate}
							onChange={(e) => setOnsetDate(e.target.value)}
							placeholder="yyyy-mm-dd"
						/>
					</div>
				</div>
				<DialogFooter>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button onClick={handleSave} disabled={saving || !display}>
						{saving && <Loader2 className="size-4 animate-spin" />}
						{editing ? "Save" : "Add"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

// ---- Medications ----

function MedicationsTab({ patientId }: { patientId: string }) {
	const [items, setItems] = useState<Medication[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<Medication | null>(null);

	const load = useCallback(() => {
		apiFetch(`/api/patients/${patientId}/medications`)
			.then((r) => r.json())
			.then((data: Medication[]) => {
				setItems(data);
				setLoading(false);
			});
	}, [patientId]);

	useEffect(() => {
		load();
	}, [load]);

	async function handleDelete(id: string) {
		await apiFetch(`/api/patients/${patientId}/medications/${id}`, {
			method: "DELETE",
		});
		load();
	}

	return (
		<>
			<div className="mb-4 flex justify-end">
				<Button
					onClick={() => {
						setEditing(null);
						setDialogOpen(true);
					}}
				>
					<Plus className="size-4" /> Add Medication
				</Button>
			</div>
			{loading ? (
				<Loader2 className="mx-auto size-5 animate-spin text-text-secondary" />
			) : items.length === 0 ? (
				<Card>
					<CardContent className="py-8 text-center text-text-secondary">
						No medications recorded yet.
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{items.map((item) => (
						<Card key={item.id} className="!py-3">
							<CardContent className="flex items-center justify-between">
								<div className="flex items-center gap-3">
									<span className="font-medium">
										{item.medicationCodeableConcept?.text ?? "Unknown"}
									</span>
									<Badge variant={statusBadgeVariant(item.status ?? "unknown")}>
										{item.status ?? "unknown"}
									</Badge>
									{item.dosage?.[0]?.text && (
										<span className="text-sm text-text-secondary">
											{item.dosage[0].text}
										</span>
									)}
								</div>
								<div className="flex gap-1">
									<Button
										variant="ghost"
										size="small"
										onClick={() => {
											setEditing(item);
											setDialogOpen(true);
										}}
									>
										<Pencil className="size-3.5" />
									</Button>
									<Button
										variant="ghost"
										size="small"
										danger
										onClick={() => item.id && handleDelete(item.id)}
									>
										<Trash2 className="size-3.5" />
									</Button>
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}
			<MedicationDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				patientId={patientId}
				editing={editing}
				onSaved={load}
			/>
		</>
	);
}

function MedicationDialog({
	open,
	onOpenChange,
	patientId,
	editing,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	patientId: string;
	editing: Medication | null;
	onSaved: () => void;
}) {
	const [display, setDisplay] = useState("");
	const [dosage, setDosage] = useState("");
	const [status, setStatus] = useState("active");
	const [startDate, setStartDate] = useState("");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (open) {
			setDisplay(editing?.medicationCodeableConcept?.text ?? "");
			setDosage(editing?.dosage?.[0]?.text ?? "");
			setStatus(editing?.status ?? "active");
			setStartDate(editing?.effectiveDateTime ?? "");
		}
	}, [open, editing]);

	async function handleSave() {
		setSaving(true);
		const body = { display, dosage, status, startDate };
		if (editing?.id) {
			await apiFetch(`/api/patients/${patientId}/medications/${editing.id}`, {
				method: "PUT",
				body: JSON.stringify(body),
			});
		} else {
			await apiFetch(`/api/patients/${patientId}/medications`, {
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
			<DialogContent>
				<DialogHeader>
					<DialogTitle>
						{editing ? "Edit Medication" : "Add Medication"}
					</DialogTitle>
				</DialogHeader>
				<div className="grid gap-4 py-4">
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
							value={dosage}
							onChange={(e) => setDosage(e.target.value)}
							placeholder="e.g. 10mg once daily"
						/>
					</div>
					<div className="space-y-2">
						<Label>Status</Label>
						<Select value={status} onValueChange={setStatus}>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="active">Active</SelectItem>
								<SelectItem value="completed">Completed</SelectItem>
								<SelectItem value="stopped">Stopped</SelectItem>
								<SelectItem value="on-hold">On Hold</SelectItem>
								<SelectItem value="intended">Intended</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<div className="space-y-2">
						<Label>Start Date</Label>
						<Input
							value={startDate}
							onChange={(e) => setStartDate(e.target.value)}
							placeholder="yyyy-mm-dd"
						/>
					</div>
				</div>
				<DialogFooter>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button onClick={handleSave} disabled={saving || !display}>
						{saving && <Loader2 className="size-4 animate-spin" />}
						{editing ? "Save" : "Add"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

// ---- Allergies ----

function AllergiesTab({ patientId }: { patientId: string }) {
	const [items, setItems] = useState<Allergy[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<Allergy | null>(null);

	const load = useCallback(() => {
		apiFetch(`/api/patients/${patientId}/allergies`)
			.then((r) => r.json())
			.then((data: Allergy[]) => {
				setItems(data);
				setLoading(false);
			});
	}, [patientId]);

	useEffect(() => {
		load();
	}, [load]);

	async function handleDelete(id: string) {
		await apiFetch(`/api/patients/${patientId}/allergies/${id}`, {
			method: "DELETE",
		});
		load();
	}

	return (
		<>
			<div className="mb-4 flex justify-end">
				<Button
					onClick={() => {
						setEditing(null);
						setDialogOpen(true);
					}}
				>
					<Plus className="size-4" /> Add Allergy
				</Button>
			</div>
			{loading ? (
				<Loader2 className="mx-auto size-5 animate-spin text-text-secondary" />
			) : items.length === 0 ? (
				<Card>
					<CardContent className="py-8 text-center text-text-secondary">
						No allergies recorded yet.
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{items.map((item) => {
						const status = item.clinicalStatus?.coding?.[0]?.code ?? "unknown";
						const severity = item.reaction?.[0]?.severity;
						return (
							<Card key={item.id} className="!py-3">
								<CardContent className="flex items-center justify-between">
									<div className="flex items-center gap-3">
										<span className="font-medium">
											{item.code?.text ?? "Unknown"}
										</span>
										<Badge variant={statusBadgeVariant(status)}>{status}</Badge>
										{severity && (
											<Badge variant={statusBadgeVariant(severity)}>
												{severity}
											</Badge>
										)}
										{item.reaction?.[0]?.manifestation?.[0]?.text && (
											<span className="text-sm text-text-secondary">
												{item.reaction[0].manifestation[0].text}
											</span>
										)}
									</div>
									<div className="flex gap-1">
										<Button
											variant="ghost"
											size="small"
											onClick={() => {
												setEditing(item);
												setDialogOpen(true);
											}}
										>
											<Pencil className="size-3.5" />
										</Button>
										<Button
											variant="ghost"
											size="small"
											danger
											onClick={() => item.id && handleDelete(item.id)}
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
			<AllergyDialog
				open={dialogOpen}
				onOpenChange={setDialogOpen}
				patientId={patientId}
				editing={editing}
				onSaved={load}
			/>
		</>
	);
}

function AllergyDialog({
	open,
	onOpenChange,
	patientId,
	editing,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	patientId: string;
	editing: Allergy | null;
	onSaved: () => void;
}) {
	const [display, setDisplay] = useState("");
	const [reaction, setReaction] = useState("");
	const [severity, setSeverity] = useState("");
	const [clinicalStatus, setClinicalStatus] = useState("active");
	const [onsetDate, setOnsetDate] = useState("");
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		if (open) {
			setDisplay(editing?.code?.text ?? "");
			setReaction(editing?.reaction?.[0]?.manifestation?.[0]?.text ?? "");
			setSeverity(editing?.reaction?.[0]?.severity ?? "");
			setClinicalStatus(editing?.clinicalStatus?.coding?.[0]?.code ?? "active");
			setOnsetDate(editing?.onsetDateTime ?? "");
		}
	}, [open, editing]);

	async function handleSave() {
		setSaving(true);
		const body = { display, reaction, severity, clinicalStatus, onsetDate };
		if (editing?.id) {
			await apiFetch(`/api/patients/${patientId}/allergies/${editing.id}`, {
				method: "PUT",
				body: JSON.stringify(body),
			});
		} else {
			await apiFetch(`/api/patients/${patientId}/allergies`, {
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
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{editing ? "Edit Allergy" : "Add Allergy"}</DialogTitle>
				</DialogHeader>
				<div className="grid gap-4 py-4">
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
							value={reaction}
							onChange={(e) => setReaction(e.target.value)}
							placeholder="e.g. Rash, hives"
						/>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Severity</Label>
							<Select value={severity} onValueChange={setSeverity}>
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
							<Select value={clinicalStatus} onValueChange={setClinicalStatus}>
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
					<div className="space-y-2">
						<Label>Onset Date</Label>
						<Input
							value={onsetDate}
							onChange={(e) => setOnsetDate(e.target.value)}
							placeholder="yyyy-mm-dd"
						/>
					</div>
				</div>
				<DialogFooter>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button onClick={handleSave} disabled={saving || !display}>
						{saving && <Loader2 className="size-4 animate-spin" />}
						{editing ? "Save" : "Add"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
