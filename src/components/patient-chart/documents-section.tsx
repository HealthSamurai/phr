import {
	Badge,
	Button,
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@health-samurai/react-components";
import { Download, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { apiFetch, getCsrfToken } from "../../lib/auth";

export interface DocumentEntry {
	id: string;
	name: string;
	date: string;
	status: string;
	summary?: string;
	contentType: string;
}

export function DocumentsSection({
	patientId,
	documents,
	onChanged,
}: {
	patientId: string;
	documents: DocumentEntry[];
	onChanged: () => void;
}) {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [uploading, setUploading] = useState(false);

	async function handleUpload(file: File) {
		setUploading(true);
		const formData = new FormData();
		formData.append("file", file);
		formData.append("name", file.name);

		const csrfToken = getCsrfToken();
		await fetch(`/api/patients/${patientId}/documents`, {
			method: "POST",
			headers: csrfToken ? { "X-CSRF-Token": csrfToken } : {},
			body: formData,
		});
		setUploading(false);
		onChanged();
	}

	async function handleDelete(docId: string) {
		await apiFetch(`/api/patients/${patientId}/documents/${docId}`, {
			method: "DELETE",
		});
		onChanged();
	}

	return (
		<Card>
			<CardHeader className="flex-row items-center justify-between">
				<div className="flex items-center gap-2">
					<FileText className="size-5 text-text-brand-primary" />
					<CardTitle>Documents</CardTitle>
				</div>
				<Button
					size="small"
					variant="secondary"
					disabled={uploading}
					onClick={() => fileInputRef.current?.click()}
				>
					{uploading ? (
						<Loader2 className="size-3.5 animate-spin" />
					) : (
						<Upload className="size-3.5" />
					)}
					Upload
				</Button>
				<input
					ref={fileInputRef}
					type="file"
					className="hidden"
					accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
					onChange={(e) => {
						const file = e.target.files?.[0];
						if (file) handleUpload(file);
						e.target.value = "";
					}}
				/>
			</CardHeader>
			<CardContent>
				{documents.length === 0 ? (
					<p className="py-4 text-center text-sm text-text-tertiary">
						No documents uploaded.
					</p>
				) : (
					<div className="divide-y">
						{documents.map((doc) => (
							<div key={doc.id} className="flex flex-col gap-2 py-3">
								<div className="flex items-center justify-between">
									<div className="flex items-center gap-2">
										<FileText className="size-4 text-text-secondary" />
										<span className="font-medium">{doc.name}</span>
										<Badge
											variant={
												doc.status === "completed"
													? "default"
													: doc.status === "failed"
														? "destructive"
														: "outline"
											}
										>
											{doc.status}
										</Badge>
										{doc.date && (
											<span className="text-sm text-text-tertiary">
												{new Date(doc.date).toLocaleDateString()}
											</span>
										)}
									</div>
									<div className="flex gap-1">
										<Button
											variant="ghost"
											size="small"
											onClick={() =>
												window.open(
													`/api/patients/${patientId}/documents/${doc.id}/download`,
													"_blank",
												)
											}
										>
											<Download className="size-3.5" />
										</Button>
										<Button
											variant="ghost"
											size="small"
											danger
											onClick={() => handleDelete(doc.id)}
										>
											<Trash2 className="size-3.5" />
										</Button>
									</div>
								</div>
								{doc.summary && (
									<p className="text-sm text-text-secondary pl-6">
										{doc.summary}
									</p>
								)}
								{doc.status === "processing" && (
									<p className="text-sm text-text-tertiary pl-6 flex items-center gap-1">
										<Loader2 className="size-3 animate-spin" />
										Generating summary...
									</p>
								)}
							</div>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
