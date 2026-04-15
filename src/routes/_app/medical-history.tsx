import Renderer from "@formbox/renderer";
import { Button } from "@health-samurai/react-components";
import {
	createFileRoute,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { theme } from "../../components/formbox-theme";
import { apiFetch, getCsrfToken } from "../../lib/auth";

export const Route = createFileRoute("/_app/medical-history")({
	validateSearch: (search: Record<string, unknown>) => ({
		patientId: (search.patientId as string) ?? "",
	}),
	component: MedicalHistoryPage,
});

function MedicalHistoryPage() {
	const { patientId } = useSearch({ from: "/_app/medical-history" });
	const navigate = useNavigate();
	const [questionnaire, setQuestionnaire] = useState<Record<
		string,
		unknown
	> | null>(null);
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (!patientId) {
			setError("Patient ID is required");
			setLoading(false);
			return;
		}

		apiFetch("/api/questionnaires/1cc49938-4e91-4b36-8c35-bbd6be71d7e0")
			.then((r) => r.json())
			.then((q: Record<string, unknown>) => {
				setQuestionnaire(q);
				setLoading(false);
			})
			.catch(() => {
				setError("Failed to load questionnaire");
				setLoading(false);
			});
	}, [patientId]);

	async function handleSubmit(response: Record<string, unknown>) {
		setSubmitting(true);
		setError(null);
		try {
			const csrfToken = getCsrfToken();
			const res = await fetch(`/api/patients/${patientId}/medical-history`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
				},
				body: JSON.stringify(response),
			});

			if (!res.ok) {
				let message = `Error ${res.status}`;
				try {
					const data = await res.json();
					message = (data as { error?: string }).error ?? message;
				} catch {
					message = (await res.text()) || message;
				}
				throw new Error(message);
			}

			navigate({
				to: "/patients/$patientId",
				params: { patientId },
			});
		} catch (e: unknown) {
			setError(e instanceof Error ? e.message : "Failed to submit form");
			setSubmitting(false);
		}
	}

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="size-6 animate-spin text-text-secondary" />
			</div>
		);
	}

	if (!questionnaire) {
		return (
			<div className="mx-auto max-w-2xl py-12 text-center">
				<p className="text-text-secondary">
					{error ?? "Questionnaire not found"}
				</p>
				<Button
					variant="secondary"
					className="mt-4"
					onClick={() => navigate({ to: "/patients" })}
				>
					Back to Patients
				</Button>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-3xl">
			<div className="mb-6 flex items-center justify-between">
				<h1 className="text-2xl font-semibold">Medical History</h1>
				<Button
					variant="secondary"
					onClick={() =>
						navigate({
							to: "/patients/$patientId",
							params: { patientId },
						})
					}
				>
					Cancel
				</Button>
			</div>

			{error && (
				<div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
					{error}
				</div>
			)}

			{submitting && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80">
					<div className="text-center">
						<Loader2 className="mx-auto mb-2 size-8 animate-spin text-text-brand-primary" />
						<p className="text-text-secondary">Submitting...</p>
					</div>
				</div>
			)}

			<Renderer
				questionnaire={questionnaire}
				fhirVersion="r4"
				onSubmit={handleSubmit}
				theme={theme}
			/>
		</div>
	);
}
