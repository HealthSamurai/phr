import {
	Badge,
	Button,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	Input,
	Label,
} from "@health-samurai/react-components";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, MessageSquare, Plus } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "../../lib/auth";

export interface ConsultationEntry {
	id: string;
	subject: string;
	status: string;
	authoredOn: string;
}

export function ConsultationsSection({
	patientId,
	consultations,
	onChanged,
}: {
	patientId: string;
	consultations: ConsultationEntry[];
	onChanged: () => void;
}) {
	const navigate = useNavigate();
	const [dialogOpen, setDialogOpen] = useState(false);
	const [subject, setSubject] = useState("");
	const [saving, setSaving] = useState(false);

	async function handleCreate() {
		setSaving(true);
		const res = await apiFetch(`/api/patients/${patientId}/consultations`, {
			method: "POST",
			body: JSON.stringify({ subject }),
		});
		if (res.ok) {
			const data = (await res.json()) as { id?: string };
			setDialogOpen(false);
			setSubject("");
			onChanged();
			if (data.id) {
				navigate({
					to: "/consultations/$consultationId",
					params: { consultationId: data.id },
					search: { patientId },
				});
			}
		}
		setSaving(false);
	}

	return (
		<Card>
			<CardHeader className="flex-row items-center justify-between">
				<div className="flex items-center gap-2">
					<MessageSquare className="size-5 text-text-brand-primary" />
					<CardTitle>Consultations</CardTitle>
				</div>
				<Button
					size="small"
					variant="secondary"
					onClick={() => setDialogOpen(true)}
				>
					<Plus className="size-3.5" /> New
				</Button>
			</CardHeader>
			<CardContent>
				{consultations.length === 0 ? (
					<p className="py-4 text-center text-sm text-text-tertiary">
						No consultations yet.
					</p>
				) : (
					<div className="divide-y">
						{consultations.map((c) => (
							<button
								type="button"
								key={c.id}
								className="flex w-full items-center justify-between py-2 hover:bg-bg-secondary -mx-6 px-6 transition-colors text-left"
								onClick={() =>
									navigate({
										to: "/consultations/$consultationId",
										params: { consultationId: c.id },
										search: { patientId },
									})
								}
							>
								<div className="flex items-center gap-2">
									<MessageSquare className="size-4 text-text-secondary" />
									<span className="font-medium">{c.subject}</span>
									<Badge
										variant={c.status === "active" ? "default" : "secondary"}
									>
										{c.status}
									</Badge>
								</div>
								<span className="text-sm text-text-tertiary">
									{new Date(c.authoredOn).toLocaleDateString()}
								</span>
							</button>
						))}
					</div>
				)}
			</CardContent>

			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>New Consultation</DialogTitle>
					</DialogHeader>
					<div className="space-y-2 py-4">
						<Label>Subject</Label>
						<Input
							value={subject}
							onChange={(e) => setSubject(e.target.value)}
							placeholder="e.g. Follow-up on blood test results"
						/>
					</div>
					<DialogFooter>
						<Button variant="secondary" onClick={() => setDialogOpen(false)}>
							Cancel
						</Button>
						<Button onClick={handleCreate} disabled={saving || !subject}>
							{saving && <Loader2 className="size-4 animate-spin" />}
							Create
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</Card>
	);
}
