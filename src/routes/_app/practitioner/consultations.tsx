import { Badge, Card, CardContent } from "@health-samurai/react-components";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, MessageSquare } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../../lib/auth";

export const Route = createFileRoute("/_app/practitioner/consultations")({
	component: PractitionerConsultationsPage,
});

interface ConsultationThread {
	id: string;
	subject: string;
	status: string;
	authoredOn: string;
	lastMessageAt?: string;
	patientId: string;
	patientName: string;
}

function PractitionerConsultationsPage() {
	const [threads, setThreads] = useState<ConsultationThread[]>([]);
	const [loading, setLoading] = useState(true);
	const navigate = useNavigate();

	const load = useCallback(() => {
		apiFetch("/api/practitioner/consultations")
			.then((r) => r.json())
			.then((data: ConsultationThread[]) => {
				setThreads(data);
				setLoading(false);
			});
	}, []);

	useEffect(() => {
		load();
	}, [load]);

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
				<h1 className="text-2xl font-semibold">Consultations</h1>
				<span className="text-sm text-text-secondary">
					{threads.length} consultation{threads.length !== 1 ? "s" : ""}
				</span>
			</div>

			{threads.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center text-text-secondary">
						No consultations from your patients yet.
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{threads.map((thread) => (
						<Card
							key={thread.id}
							className="!py-3 cursor-pointer transition-colors hover:border-border-primary_hover"
							onClick={() =>
								navigate({
									to: "/consultations/$consultationId",
									params: { consultationId: thread.id },
									search: { patientId: thread.patientId },
								})
							}
						>
							<CardContent className="flex items-center justify-between">
								<div className="flex items-center gap-3">
									<MessageSquare className="size-4 text-text-secondary" />
									<div className="flex flex-col">
										<span className="font-medium">{thread.subject}</span>
										<span className="text-sm text-text-tertiary">
											{thread.patientName}
										</span>
									</div>
									<Badge
										variant={
											thread.status === "active" ? "default" : "secondary"
										}
									>
										{thread.status}
									</Badge>
								</div>
								<div className="flex flex-col items-end text-sm text-text-tertiary">
									<span>
										{new Date(thread.authoredOn).toLocaleDateString()}
									</span>
									{thread.lastMessageAt && (
										<span className="text-xs">
											Last message:{" "}
											{new Date(thread.lastMessageAt).toLocaleTimeString([], {
												hour: "2-digit",
												minute: "2-digit",
											})}
										</span>
									)}
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
