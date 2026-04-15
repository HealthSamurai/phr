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

export const Route = createFileRoute("/_app/intake-form")({
	validateSearch: (search: Record<string, unknown>) => ({
		patientId: (search.patientId as string) ?? "new",
	}),
	component: IntakeFormPage,
});

function IntakeFormPage() {
	const { patientId } = useSearch({ from: "/_app/intake-form" });
	const navigate = useNavigate();
	const [questionnaire, setQuestionnaire] = useState<Record<
		string,
		unknown
	> | null>(null);
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const isNewPatient = patientId === "new";

	useEffect(() => {
		apiFetch("/api/questionnaires/20f5c7eb-7abd-4b56-b26e-842d676d3c20")
			.then((r) => r.json())
			.then((q: Record<string, unknown>) => {
				setQuestionnaire(q);
				setLoading(false);
			})
			.catch(() => {
				setError("Failed to load questionnaire");
				setLoading(false);
			});
	}, []);

	async function handleSubmit(response: Record<string, unknown>) {
		setSubmitting(true);
		setError(null);
		try {
			const csrfToken = getCsrfToken();
			const res = await fetch(`/api/patients/${patientId}/intake-form`, {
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

			const data = await res.json();
			const newPatientId = (data as { patientId?: string }).patientId;

			if (isNewPatient && newPatientId) {
				navigate({ to: "/patients" });
			} else {
				navigate({ to: "/health-record" });
			}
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
				<h1 className="text-2xl font-semibold">
					{isNewPatient ? "New Patient Intake" : "Update Patient Info"}
				</h1>
				<Button
					variant="secondary"
					onClick={() => navigate({ to: "/patients" })}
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
