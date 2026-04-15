/**
 * Generic CRUD health section — used for Problems, Medications, Allergies
 */

import {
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
} from "@health-samurai/react-components";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "../../lib/auth";

export function HealthSection<T extends { id?: string }>({
	title,
	icon,
	items,
	patientId,
	resource,
	onChanged,
	renderItem,
	dialogFields,
	getDisplay,
	getExtra,
	buildBody,
}: {
	title: string;
	icon: React.ReactNode;
	items: T[];
	patientId: string;
	resource: string;
	onChanged: () => void;
	renderItem: (item: T) => React.ReactNode;
	dialogFields: (
		display: string,
		setDisplay: (v: string) => void,
		extra: Record<string, string>,
		setExtra: (v: Record<string, string>) => void,
	) => React.ReactNode;
	getDisplay: (item: T) => string;
	getExtra: (item: T) => Record<string, string>;
	buildBody: (
		display: string,
		extra: Record<string, string>,
	) => Record<string, unknown>;
}) {
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editing, setEditing] = useState<T | null>(null);
	const [display, setDisplay] = useState("");
	const [extra, setExtra] = useState<Record<string, string>>({});
	const [saving, setSaving] = useState(false);

	function openCreate() {
		setEditing(null);
		setDisplay("");
		setExtra({});
		setDialogOpen(true);
	}

	function openEdit(item: T) {
		setEditing(item);
		setDisplay(getDisplay(item));
		setExtra(getExtra(item));
		setDialogOpen(true);
	}

	async function handleSave() {
		setSaving(true);
		const body = buildBody(display, extra);
		if (editing?.id) {
			await apiFetch(`/api/patients/${patientId}/${resource}/${editing.id}`, {
				method: "PUT",
				body: JSON.stringify(body),
			});
		} else {
			await apiFetch(`/api/patients/${patientId}/${resource}`, {
				method: "POST",
				body: JSON.stringify(body),
			});
		}
		setSaving(false);
		setDialogOpen(false);
		onChanged();
	}

	async function handleDelete(id: string) {
		await apiFetch(`/api/patients/${patientId}/${resource}/${id}`, {
			method: "DELETE",
		});
		onChanged();
	}

	return (
		<Card>
			<CardHeader className="flex-row items-center justify-between">
				<div className="flex items-center gap-2">
					{icon}
					<CardTitle>{title}</CardTitle>
				</div>
				<Button size="small" variant="secondary" onClick={openCreate}>
					<Plus className="size-3.5" /> Add
				</Button>
			</CardHeader>
			<CardContent>
				{items.length === 0 ? (
					<p className="py-4 text-center text-sm text-text-tertiary">
						No {title.toLowerCase()} recorded.
					</p>
				) : (
					<div className="divide-y">
						{items.map((item) => (
							<div
								key={item.id}
								className="flex items-center justify-between py-2"
							>
								<div className="flex items-center gap-2">
									{renderItem(item)}
								</div>
								<div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 [div:hover>&]:opacity-100">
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
							</div>
						))}
					</div>
				)}
			</CardContent>

			<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{editing ? `Edit ${title}` : `Add ${title}`}
						</DialogTitle>
					</DialogHeader>
					<div className="grid gap-4 py-4">
						{dialogFields(display, setDisplay, extra, setExtra)}
					</div>
					<DialogFooter>
						<Button variant="secondary" onClick={() => setDialogOpen(false)}>
							Cancel
						</Button>
						<Button onClick={handleSave} disabled={saving || !display}>
							{saving && <Loader2 className="size-4 animate-spin" />}
							{editing ? "Save" : "Add"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</Card>
	);
}

export function ReadOnlySection({
	title,
	icon,
	items,
	renderItem,
}: {
	title: string;
	icon: React.ReactNode;
	items: Record<string, unknown>[];
	renderItem: (item: Record<string, unknown>) => React.ReactNode;
}) {
	if (items.length === 0) return null;

	return (
		<Card>
			<CardHeader className="flex-row items-center">
				<div className="flex items-center gap-2">
					{icon}
					<CardTitle>{title}</CardTitle>
				</div>
			</CardHeader>
			<CardContent>
				<div className="divide-y">
					{items.map((item, i) => (
						<div
							key={(item.id as string) ?? i}
							className="flex items-center gap-2 py-2"
						>
							{renderItem(item)}
						</div>
					))}
				</div>
			</CardContent>
		</Card>
	);
}
