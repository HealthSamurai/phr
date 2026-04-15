/**
 * Shared types for patient chart health record sections
 */

export interface Problem {
	id?: string;
	code?: { text?: string };
	clinicalStatus?: { coding?: Array<{ code?: string }> };
	onsetDateTime?: string;
}

export interface Medication {
	id?: string;
	medicationCodeableConcept?: { text?: string };
	status?: string;
	dosage?: Array<{ text?: string }>;
}

export interface Allergy {
	id?: string;
	code?: { text?: string };
	clinicalStatus?: { coding?: Array<{ code?: string }> };
	reaction?: Array<{
		manifestation?: Array<{ text?: string }>;
		severity?: string;
	}>;
}
