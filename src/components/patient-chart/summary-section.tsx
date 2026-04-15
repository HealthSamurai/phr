import {
	Button,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
	Textarea,
} from "@health-samurai/react-components";
import {
	Check,
	ClipboardList,
	Clock,
	HeartPulse,
	Loader2,
	Pencil,
	Pill,
	ShieldAlert,
	Users,
	X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../lib/auth";

const SECTION_ICONS: Record<string, React.ReactNode> = {
	"11450-4": <HeartPulse className="size-4 text-pink-500" />,
	"10160-0": <Pill className="size-4 text-green-500" />,
	"48765-2": <ShieldAlert className="size-4 text-red-500" />,
	"11348-0": <Clock className="size-4 text-blue-500" />,
	"29762-2": <Users className="size-4 text-teal-500" />,
	"10157-6": <Users className="size-4 text-amber-500" />,
};

interface SummaryData {
	id: string;
	status: string;
	date: string;
	sections: Array<{
		code: string;
		title: string;
		text: string;
		textStatus: string;
	}>;
}

export function SummarySection({ patientId }: { patientId: string }) {
	const [summary, setSummary] = useState<SummaryData | null>(null);
	const [loading, setLoading] = useState(true);
	const [creating, setCreating] = useState(false);
	const [editingCode, setEditingCode] = useState<string | null>(null);
	const [editText, setEditText] = useState("");
	const [saving, setSaving] = useState(false);

	const load = useCallback(() => {
		apiFetch(`/api/patients/${patientId}/summary`)
			.then((r) => r.json())
			.then((data: { summary: SummaryData | null }) => {
				setSummary(data.summary);
				setLoading(false);
			});
	}, [patientId]);

	useEffect(() => {
		load();
	}, [load]);

	async function handleCreate() {
		setCreating(true);
		await apiFetch(`/api/patients/${patientId}/summary`, {
			method: "POST",
		});
		setCreating(false);
		load();
	}

	async function handleSaveSection(sectionCode: string) {
		setSaving(true);
		await apiFetch(
			`/api/patients/${patientId}/summary/sections/${sectionCode}`,
			{ method: "PUT", body: JSON.stringify({ text: editText }) },
		);
		setSaving(false);
		setEditingCode(null);
		load();
	}

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-5 animate-spin text-text-secondary" />
			</div>
		);
	}

	if (!summary) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<ClipboardList className="mx-auto mb-3 size-10 text-text-tertiary" />
					<p className="mb-4 text-text-secondary">
						No patient summary exists yet.
					</p>
					<Button onClick={handleCreate} disabled={creating}>
						{creating && <Loader2 className="size-4 animate-spin" />}
						Create Summary
					</Button>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex items-center justify-between">
				<p className="text-sm text-text-tertiary">
					Last updated: {new Date(summary.date).toLocaleString()}
				</p>
			</div>

			<div className="grid gap-4 md:grid-cols-2">
				{summary.sections.map((section) => {
					const isEditing = editingCode === section.code;
					const isTodo = section.text.startsWith("TODO:");
					return (
						<Card key={section.code}>
							<CardHeader className="flex-row items-center justify-between !pb-0">
								<div className="flex items-center gap-2">
									{SECTION_ICONS[section.code] ?? (
										<ClipboardList className="size-4 text-text-secondary" />
									)}
									<CardTitle className="text-sm">{section.title}</CardTitle>
								</div>
								{!isEditing && (
									<Button
										variant="ghost"
										size="small"
										onClick={() => {
											setEditingCode(section.code);
											setEditText(section.text);
										}}
									>
										<Pencil className="size-3.5" />
									</Button>
								)}
							</CardHeader>
							<CardContent>
								{isEditing ? (
									<div className="space-y-2">
										<Textarea
											value={editText}
											onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
												setEditText(e.target.value)
											}
											rows={5}
											className="text-sm"
										/>
										<div className="flex justify-end gap-2">
											<Button
												variant="ghost"
												size="small"
												onClick={() => setEditingCode(null)}
											>
												<X className="size-3.5" /> Cancel
											</Button>
											<Button
												size="small"
												onClick={() => handleSaveSection(section.code)}
												disabled={saving}
											>
												{saving ? (
													<Loader2 className="size-3.5 animate-spin" />
												) : (
													<Check className="size-3.5" />
												)}
												Save
											</Button>
										</div>
									</div>
								) : (
									<p
										className={`whitespace-pre-wrap text-sm ${isTodo ? "italic text-text-tertiary" : "text-text-primary"}`}
									>
										{section.text}
									</p>
								)}
							</CardContent>
						</Card>
					);
				})}
			</div>
		</div>
	);
}
