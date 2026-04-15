import {
	Avatar,
	AvatarFallback,
	Badge,
	Card,
	CardContent,
} from "@health-samurai/react-components";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { Patient } from "../../../fhir-types/hl7-fhir-r4-core/Patient";
import { apiFetch } from "../../../lib/auth";
import {
	getAge,
	getDisplayName,
	getInitials,
} from "../../../lib/patient-utils";

export const Route = createFileRoute("/_app/practitioner/patients")({
	component: PractitionerPatientsPage,
});

function PractitionerPatientsPage() {
	const [patients, setPatients] = useState<Patient[]>([]);
	const [loading, setLoading] = useState(true);
	const navigate = useNavigate();

	const load = useCallback(() => {
		apiFetch("/api/practitioner/patients")
			.then((r) => r.json())
			.then((data: Patient[]) => {
				setPatients(data);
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
				<h1 className="text-2xl font-semibold">My Patients</h1>
				<span className="text-sm text-text-secondary">
					{patients.length} patient{patients.length !== 1 ? "s" : ""}
				</span>
			</div>

			{patients.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center text-text-secondary">
						No patients assigned to you yet. Contact an admin to get patient
						assignments.
					</CardContent>
				</Card>
			) : (
				<div className="space-y-2">
					{patients.map((patient) => {
						const id = patient.id ?? "";
						const age = getAge(patient.birthDate);
						return (
							<Card
								key={id}
								className="!py-3 cursor-pointer transition-colors hover:border-border-primary_hover"
								onClick={() =>
									navigate({
										to: "/patients/$patientId",
										params: { patientId: id },
										search: { from: "practitioner" },
									})
								}
							>
								<CardContent className="flex items-center gap-3">
									<Avatar className="size-10">
										<AvatarFallback>{getInitials(patient)}</AvatarFallback>
									</Avatar>
									<div className="flex-1">
										<span className="font-medium">
											{getDisplayName(patient)}
										</span>
									</div>
									<div className="flex items-center gap-2">
										{patient.gender && (
											<span className="text-sm capitalize text-text-secondary">
												{patient.gender}
											</span>
										)}
										{age && <Badge variant="secondary">{age}</Badge>}
										{patient.birthDate && (
											<span className="text-sm text-text-tertiary">
												{patient.birthDate}
											</span>
										)}
									</div>
								</CardContent>
							</Card>
						);
					})}
				</div>
			)}
		</div>
	);
}
