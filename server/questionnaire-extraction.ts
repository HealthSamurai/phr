/**
 * QuestionnaireResponse Extraction Engine
 *
 * Transforms QuestionnaireResponse answers into discrete FHIR resources
 * (Patient, Consent, Condition, MedicationStatement, AllergyIntolerance, etc.)
 */

import type { Bundle } from "../src/fhir-types/hl7-fhir-r4-core/Bundle";
import type { Patient } from "../src/fhir-types/hl7-fhir-r4-core/Patient";

// =============================================================================
// Types
// =============================================================================

interface QRItem {
	linkId: string;
	text?: string;
	answer?: QRAnswer[];
	item?: QRItem[];
}

interface QRAnswer {
	valueString?: string;
	valueDate?: string;
	valueBoolean?: boolean;
	valueInteger?: number;
	valueCoding?: {
		system?: string;
		code?: string;
		display?: string;
	};
	item?: QRItem[];
}

interface QuestionnaireResponse {
	resourceType: "QuestionnaireResponse";
	id?: string;
	item?: QRItem[];
	[key: string]: any;
}

interface ExtractionResult {
	bundle: Bundle;
	errors: string[];
}

// =============================================================================
// QR Navigation Utilities
// =============================================================================

/**
 * Find an item by linkId in a nested QR item tree
 */
export function findItem(
	items: QRItem[] | undefined,
	linkId: string,
): QRItem | undefined {
	if (!items) return undefined;
	for (const item of items) {
		if (item.linkId === linkId) return item;
		// Search in nested items
		if (item.item) {
			const found = findItem(item.item, linkId);
			if (found) return found;
		}
		// Search in answer items (groups within answers)
		if (item.answer) {
			for (const answer of item.answer) {
				if (answer.item) {
					const found = findItem(answer.item, linkId);
					if (found) return found;
				}
			}
		}
	}
	return undefined;
}

/**
 * Find all items matching a linkId (for repeating groups)
 */
export function findAllItems(
	items: QRItem[] | undefined,
	linkId: string,
): QRItem[] {
	const results: QRItem[] = [];
	if (!items) return results;
	for (const item of items) {
		if (item.linkId === linkId) results.push(item);
		if (item.item) results.push(...findAllItems(item.item, linkId));
		if (item.answer) {
			for (const answer of item.answer) {
				if (answer.item) results.push(...findAllItems(answer.item, linkId));
			}
		}
	}
	return results;
}

/**
 * Get string answer value from a QR item
 */
export function getAnswerString(
	items: QRItem[] | undefined,
	linkId: string,
): string | undefined {
	const item = findItem(items, linkId);
	if (!item?.answer?.[0]) return undefined;
	const a = item.answer[0];
	return (
		a.valueString ?? a.valueCoding?.display ?? a.valueCoding?.code ?? undefined
	);
}

/**
 * Get coding answer from a QR item
 */
export function getAnswerCoding(
	items: QRItem[] | undefined,
	linkId: string,
): { system?: string; code?: string; display?: string } | undefined {
	const item = findItem(items, linkId);
	return item?.answer?.[0]?.valueCoding ?? undefined;
}

/**
 * Get boolean answer from a QR item
 */
export function getAnswerBoolean(
	items: QRItem[] | undefined,
	linkId: string,
): boolean | undefined {
	const item = findItem(items, linkId);
	return item?.answer?.[0]?.valueBoolean ?? undefined;
}

/**
 * Get date answer from a QR item
 */
export function getAnswerDate(
	items: QRItem[] | undefined,
	linkId: string,
): string | undefined {
	const item = findItem(items, linkId);
	return item?.answer?.[0]?.valueDate ?? undefined;
}

/**
 * Get integer answer from a QR item
 */
export function getAnswerInteger(
	items: QRItem[] | undefined,
	linkId: string,
): number | undefined {
	const item = findItem(items, linkId);
	return item?.answer?.[0]?.valueInteger ?? undefined;
}

/**
 * Get all coding answers from a QR item (for repeating choice items)
 */
export function getAllAnswerCodings(
	items: QRItem[] | undefined,
	linkId: string,
): { system?: string; code?: string; display?: string }[] {
	const item = findItem(items, linkId);
	if (!item?.answer) return [];
	return item.answer
		.map((a) => a.valueCoding)
		.filter((c): c is NonNullable<typeof c> => !!c);
}

// =============================================================================
// Basic Info & Consent Extraction
// =============================================================================

/**
 * Extract Patient resource from basic-info-consent QuestionnaireResponse
 */
export function extractPatientFromBasicInfo(
	qr: QuestionnaireResponse,
	patientId: string,
): Patient {
	const items = qr.item;

	// Identity section
	const firstName = getAnswerString(items, "intro.identity.first");
	const middleName = getAnswerString(items, "intro.identity.middle");
	const lastName = getAnswerString(items, "intro.identity.last");
	const dob = getAnswerDate(items, "intro.identity.dob");
	const sexCoding = getAnswerCoding(items, "intro.identity.sex");
	const phone = getAnswerString(items, "intro.identity.phone");
	const email = getAnswerString(items, "intro.identity.email");
	const languageCoding = getAnswerCoding(items, "intro.identity.language");

	// Address fields
	const addressLine1 = getAnswerString(items, "intro.identity.address.line1");
	const addressLine2 = getAnswerString(items, "intro.identity.address.line2");
	const city = getAnswerString(items, "intro.identity.address.city");
	const state = getAnswerString(items, "intro.identity.address.state");
	const postal = getAnswerString(items, "intro.identity.address.postal");
	const country = getAnswerString(items, "intro.identity.address.country");

	// Map sex to FHIR gender
	let gender: Patient["gender"];
	if (sexCoding?.code) {
		const code = sexCoding.code;
		if (code === "F" || code === "female") gender = "female";
		else if (code === "M" || code === "male") gender = "male";
		else if (
			code === "other" ||
			code === "intersex" ||
			code === "32570691000036108" ||
			sexCoding?.system?.includes("snomed")
		)
			gender = "other";
		else gender = "unknown";
	}

	// Build name
	const given: string[] = [];
	if (firstName) given.push(firstName);
	if (middleName) given.push(middleName);

	// Build telecom
	const telecom: Patient["telecom"] = [];
	if (phone) telecom.push({ system: "phone", value: phone, use: "home" });
	if (email) telecom.push({ system: "email", value: email });

	// Build address
	const addressLines: string[] = [];
	if (addressLine1) addressLines.push(addressLine1);
	if (addressLine2) addressLines.push(addressLine2);

	const address: Patient["address"] =
		addressLines.length || city || state || postal || country
			? [
					{
						...(addressLines.length ? { line: addressLines } : {}),
						...(city ? { city } : {}),
						...(state ? { state } : {}),
						...(postal ? { postalCode: postal } : {}),
						...(country ? { country } : {}),
					},
				]
			: undefined;

	// Build communication
	const communication: Patient["communication"] = languageCoding?.code
		? [
				{
					language: {
						coding: [
							{
								system: "urn:ietf:bcp:47",
								code: languageCoding.code,
								...(languageCoding.display
									? { display: languageCoding.display }
									: {}),
							},
						],
					},
				},
			]
		: undefined;

	// Emergency contact section
	const emergencyName = getAnswerString(items, "intro.emergency.name");
	const emergencyRelCoding = getAnswerCoding(
		items,
		"intro.emergency.relationship",
	);
	const emergencyPhone = getAnswerString(items, "intro.emergency.phone");
	const isMinor = getAnswerBoolean(items, "intro.emergency.minor");

	const contacts: NonNullable<Patient["contact"]> = [];

	if (emergencyName || emergencyPhone) {
		const contact: NonNullable<Patient["contact"]>[0] = {};
		if (emergencyName) contact.name = { text: emergencyName };
		if (emergencyRelCoding) {
			contact.relationship = [
				{
					coding: [
						{
							system: "http://terminology.hl7.org/CodeSystem/v3-RoleCode",
							code: emergencyRelCoding.code,
							...(emergencyRelCoding.display
								? { display: emergencyRelCoding.display }
								: {}),
						},
					],
				},
			];
		}
		if (emergencyPhone) {
			contact.telecom = [{ system: "phone", value: emergencyPhone }];
		}
		contacts.push(contact);
	}

	// Guardian (if minor)
	if (isMinor) {
		const guardianName = getAnswerString(
			items,
			"intro.emergency.guardian.name",
		);
		const guardianRelCoding = getAnswerCoding(
			items,
			"intro.emergency.guardian.relationship",
		);
		const guardianPhone = getAnswerString(
			items,
			"intro.emergency.guardian.phone",
		);
		const guardianEmail = getAnswerString(
			items,
			"intro.emergency.guardian.email",
		);

		if (guardianName || guardianPhone) {
			const guardianContact: NonNullable<Patient["contact"]>[0] = {};
			if (guardianName) guardianContact.name = { text: guardianName };
			if (guardianRelCoding) {
				guardianContact.relationship = [
					{
						coding: [
							{
								system: "http://terminology.hl7.org/CodeSystem/v3-RoleCode",
								code: guardianRelCoding.code,
								...(guardianRelCoding.display
									? { display: guardianRelCoding.display }
									: {}),
							},
						],
					},
				];
			}
			const guardianTelecom: NonNullable<Patient["contact"]>[0]["telecom"] = [];
			if (guardianPhone)
				guardianTelecom.push({ system: "phone", value: guardianPhone });
			if (guardianEmail)
				guardianTelecom.push({ system: "email", value: guardianEmail });
			if (guardianTelecom.length) guardianContact.telecom = guardianTelecom;
			contacts.push(guardianContact);
		}
	}

	const patient: Patient = {
		resourceType: "Patient",
		id: patientId,
		active: true,
		...(given.length || lastName
			? {
					name: [
						{
							...(given.length ? { given } : {}),
							...(lastName ? { family: lastName } : {}),
						},
					],
				}
			: {}),
		...(dob ? { birthDate: dob } : {}),
		...(gender ? { gender } : {}),
		...(telecom.length ? { telecom } : {}),
		...(address ? { address } : {}),
		...(communication ? { communication } : {}),
		...(contacts.length ? { contact: contacts } : {}),
	};

	return patient;
}

/**
 * Extract Consent resources from basic-info-consent QuestionnaireResponse
 */
export function extractConsentsFromBasicInfo(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const consents: any[] = [];
	const now = new Date().toISOString().split("T")[0]; // date only

	// Consent to treatment (care_contact)
	const careContact = getAnswerBoolean(items, "intro.consents.care_contact");
	if (careContact !== undefined) {
		consents.push({
			resourceType: "Consent",
			status: "active",
			scope: {
				coding: [
					{
						system: "http://terminology.hl7.org/CodeSystem/consentscope",
						code: "patient-privacy",
					},
				],
			},
			category: [
				{
					coding: [
						{
							system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
							code: "TREAT",
						},
					],
				},
			],
			patient: { reference: `Patient/${patientId}` },
			dateTime: now,
			policyRule: {
				coding: [
					{
						system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
						code: "OPTIN",
					},
				],
			},
			provision: {
				type: careContact ? "permit" : "deny",
			},
		});
	}

	// Information sharing (share_care_team)
	const shareCareTeam = getAnswerBoolean(
		items,
		"intro.consents.share_care_team",
	);
	if (shareCareTeam !== undefined) {
		consents.push({
			resourceType: "Consent",
			status: "active",
			scope: {
				coding: [
					{
						system: "http://terminology.hl7.org/CodeSystem/consentscope",
						code: "patient-privacy",
					},
				],
			},
			category: [
				{
					coding: [
						{
							system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
							code: "HMARKT",
						},
					],
				},
			],
			patient: { reference: `Patient/${patientId}` },
			dateTime: now,
			policyRule: {
				coding: [
					{
						system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
						code: "OPTIN",
					},
				],
			},
			provision: {
				type: shareCareTeam ? "permit" : "deny",
			},
		});
	}

	return consents;
}

/**
 * Extract all resources from basic-info-consent QuestionnaireResponse
 * Returns a FHIR transaction Bundle
 *
 * When qrId is provided, adds a PATCH entry to set the QR's subject reference
 * to the patient. This is used when the QR was saved without a subject
 * (e.g. for new patients where the Patient doesn't exist yet).
 */
export function extractBasicInfoConsent(
	qr: QuestionnaireResponse,
	patientId: string,
	qrId?: string,
): ExtractionResult {
	const errors: string[] = [];
	const entries: NonNullable<Bundle["entry"]> = [];

	// Extract Patient (PUT to update/create)
	try {
		const patient = extractPatientFromBasicInfo(qr, patientId);
		entries.push({
			resource: patient as any,
			request: {
				method: "PUT",
				url: `Patient/${patientId}`,
			},
		});
	} catch (e: any) {
		errors.push(`Patient extraction failed: ${e.message}`);
	}

	// Extract Consents (POST to create new)
	try {
		const consents = extractConsentsFromBasicInfo(qr, patientId);
		for (const consent of consents) {
			entries.push({
				resource: consent,
				request: {
					method: "POST",
					url: "Consent",
				},
			});
		}
	} catch (e: any) {
		errors.push(`Consent extraction failed: ${e.message}`);
	}

	// Update QR subject reference if savedQR is provided
	// Uses PUT with the full QR to set the subject after Patient is created
	if (qrId) {
		entries.push({
			resource: {
				...qr,
				id: qrId,
				subject: {
					reference: `Patient/${patientId}`,
				},
			} as any,
			request: {
				method: "PUT",
				url: `QuestionnaireResponse/${qrId}`,
			},
		});
	}

	const bundle: Bundle = {
		resourceType: "Bundle",
		type: "transaction",
		entry: entries,
	};

	return { bundle, errors };
}

// =============================================================================
// Medical History Extraction
// =============================================================================

/**
 * Extract AllergyIntolerance resources from medical history QR
 * Section 1: Allergies & Reactions
 */
export function extractAllergies(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const allergies: any[] = [];

	// Medication allergies
	const medsAny = getAnswerCoding(items, "anamnesis.allergies.meds.any");
	if (medsAny?.code === "Y") {
		const medAllergyItems = findAllItems(
			items,
			"anamnesis.allergies.meds.list",
		);
		for (const entry of medAllergyItems) {
			const substance = getAnswerString(
				entry.item,
				"anamnesis.allergies.meds.list.substance",
			);
			const reaction = getAnswerString(
				entry.item,
				"anamnesis.allergies.meds.list.reaction",
			);
			const severityCoding = getAnswerCoding(
				entry.item,
				"anamnesis.allergies.meds.list.severity",
			);

			if (!substance) continue;

			const allergy: any = {
				resourceType: "AllergyIntolerance",
				clinicalStatus: {
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical",
							code: "active",
						},
					],
				},
				verificationStatus: {
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/allergyintolerance-verification",
							code: "unconfirmed",
						},
					],
				},
				category: ["medication"],
				code: { text: substance },
				patient: { reference: `Patient/${patientId}` },
			};

			if (reaction || severityCoding?.code) {
				allergy.reaction = [
					{
						...(reaction
							? { manifestation: [{ text: reaction }] }
							: { manifestation: [{ text: "Unknown" }] }),
						...(severityCoding?.code ? { severity: severityCoding.code } : {}),
					},
				];
			}

			allergies.push(allergy);
		}
	}

	// Other allergies (food, environmental, etc.)
	const otherAny = getAnswerCoding(items, "anamnesis.allergies.other.any");
	if (otherAny?.code === "Y") {
		const otherAllergyItems = findAllItems(
			items,
			"anamnesis.allergies.other.list",
		);
		for (const entry of otherAllergyItems) {
			const allergen = getAnswerString(
				entry.item,
				"anamnesis.allergies.other.list.allergen",
			);
			const categoryCoding = getAnswerCoding(
				entry.item,
				"anamnesis.allergies.other.list.category",
			);
			const lifeThreat = getAnswerBoolean(
				entry.item,
				"anamnesis.allergies.other.list.life_threat",
			);
			const reaction = getAnswerString(
				entry.item,
				"anamnesis.allergies.other.list.reaction",
			);

			if (!allergen) continue;

			// Map category coding to FHIR category
			let category: string | undefined;
			if (
				categoryCoding?.system ===
				"http://hl7.org/fhir/allergy-intolerance-category"
			) {
				category = categoryCoding.code; // food or environment
			}

			const allergy: any = {
				resourceType: "AllergyIntolerance",
				clinicalStatus: {
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical",
							code: "active",
						},
					],
				},
				verificationStatus: {
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/allergyintolerance-verification",
							code: "unconfirmed",
						},
					],
				},
				...(category ? { category: [category] } : {}),
				criticality: lifeThreat ? "high" : "low",
				code: { text: allergen },
				patient: { reference: `Patient/${patientId}` },
			};

			if (reaction) {
				allergy.reaction = [{ manifestation: [{ text: reaction }] }];
			}

			allergies.push(allergy);
		}
	}

	return allergies;
}

/**
 * Extract Condition resources from medical history QR
 * Section 2: Medical History
 */
export function extractConditions(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const conditions: any[] = [];
	const now = new Date().toISOString().split("T")[0];

	const conditionsAny = getAnswerCoding(
		items,
		"anamnesis.history.conditions.any",
	);
	if (conditionsAny?.code !== "Y") return conditions;

	// Multi-select coded conditions
	const codings = getAllAnswerCodings(
		items,
		"anamnesis.history.conditions.list",
	);
	for (const coding of codings) {
		// Skip "Other" - handled separately via free text
		if (coding.code === "OTH") continue;

		conditions.push({
			resourceType: "Condition",
			clinicalStatus: {
				coding: [
					{
						system: "http://terminology.hl7.org/CodeSystem/condition-clinical",
						code: "active",
					},
				],
			},
			verificationStatus: {
				coding: [
					{
						system:
							"http://terminology.hl7.org/CodeSystem/condition-ver-status",
						code: "unconfirmed",
					},
				],
			},
			category: [
				{
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/condition-category",
							code: "problem-list-item",
						},
					],
				},
			],
			code: {
				coding: [
					{
						system: coding.system,
						code: coding.code,
						...(coding.display ? { display: coding.display } : {}),
					},
				],
			},
			subject: { reference: `Patient/${patientId}` },
			recordedDate: now,
		});
	}

	// Free text "Other" condition
	const otherText = getAnswerString(
		items,
		"anamnesis.history.conditions.other_text",
	);
	if (otherText) {
		conditions.push({
			resourceType: "Condition",
			clinicalStatus: {
				coding: [
					{
						system: "http://terminology.hl7.org/CodeSystem/condition-clinical",
						code: "active",
					},
				],
			},
			verificationStatus: {
				coding: [
					{
						system:
							"http://terminology.hl7.org/CodeSystem/condition-ver-status",
						code: "unconfirmed",
					},
				],
			},
			category: [
				{
					coding: [
						{
							system:
								"http://terminology.hl7.org/CodeSystem/condition-category",
							code: "problem-list-item",
						},
					],
				},
			],
			code: { text: otherText },
			subject: { reference: `Patient/${patientId}` },
			recordedDate: now,
		});
	}

	return conditions;
}

/**
 * Extract Procedure resources (surgeries) from medical history QR
 * Section 3: Surgeries
 */
export function extractProcedures(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const procedures: any[] = [];

	const surgeriesAny = getAnswerBoolean(
		items,
		"anamnesis.surgical.surgeries.any",
	);
	if (!surgeriesAny) return procedures;

	const surgeryItems = findAllItems(items, "anamnesis.surgical.surgeries.list");
	for (const entry of surgeryItems) {
		const name = getAnswerString(
			entry.item,
			"anamnesis.surgical.surgeries.list.name",
		);
		const year = getAnswerInteger(
			entry.item,
			"anamnesis.surgical.surgeries.list.year",
		);

		if (!name) continue;

		procedures.push({
			resourceType: "Procedure",
			status: "completed",
			category: {
				coding: [
					{
						system: "http://snomed.info/sct",
						code: "387713003",
						display: "Surgical procedure",
					},
				],
			},
			code: { text: name },
			subject: { reference: `Patient/${patientId}` },
			...(year ? { performedDateTime: `${year}` } : {}),
		});
	}

	return procedures;
}

/**
 * Extract Encounter resources (hospitalizations) from medical history QR
 * Section 3: Hospitalizations
 */
export function extractEncounters(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const encounters: any[] = [];

	const hospAny = getAnswerBoolean(items, "anamnesis.surgical.hosp.any");
	if (!hospAny) return encounters;

	const hospItems = findAllItems(items, "anamnesis.surgical.hosp.list");
	for (const entry of hospItems) {
		const reason = getAnswerString(
			entry.item,
			"anamnesis.surgical.hosp.list.reason",
		);
		const date = getAnswerDate(entry.item, "anamnesis.surgical.hosp.list.date");

		if (!reason) continue;

		encounters.push({
			resourceType: "Encounter",
			status: "finished",
			class: {
				system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
				code: "IMP",
				display: "inpatient encounter",
			},
			reasonCode: [{ text: reason }],
			subject: { reference: `Patient/${patientId}` },
			...(date ? { period: { start: date } } : {}),
		});
	}

	return encounters;
}

/**
 * Extract Device resources from medical history QR
 * Section 3: Implanted Devices
 */
export function extractDevices(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const devices: any[] = [];

	const deviceCodings = getAllAnswerCodings(
		items,
		"anamnesis.surgical.devices",
	);
	for (const coding of deviceCodings) {
		if (coding.code === "OTH") continue; // handled via free text

		devices.push({
			resourceType: "Device",
			status: "active",
			type: {
				coding: [
					{
						system: coding.system,
						code: coding.code,
						...(coding.display ? { display: coding.display } : {}),
					},
				],
			},
			patient: { reference: `Patient/${patientId}` },
		});
	}

	// Free text "Other" device
	const otherDevice = getAnswerString(
		items,
		"anamnesis.surgical.devices.other_text",
	);
	if (otherDevice) {
		devices.push({
			resourceType: "Device",
			status: "active",
			type: { text: otherDevice },
			patient: { reference: `Patient/${patientId}` },
		});
	}

	return devices;
}

/**
 * Extract Observation resources (social history) from medical history QR
 * Section 4: Social History
 */
export function extractSocialHistoryObservations(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const observations: any[] = [];
	const now = new Date().toISOString().split("T")[0];

	const socialHistoryCategory = [
		{
			coding: [
				{
					system: "http://terminology.hl7.org/CodeSystem/observation-category",
					code: "social-history",
				},
			],
		},
	];

	// Tobacco use
	const tobaccoCoding = getAnswerCoding(items, "anamnesis.social.tobacco");
	if (tobaccoCoding?.code) {
		observations.push({
			resourceType: "Observation",
			status: "final",
			category: socialHistoryCategory,
			code: {
				coding: [
					{
						system: "http://loinc.org",
						code: "72166-2",
						display: "Tobacco smoking status",
					},
				],
			},
			subject: { reference: `Patient/${patientId}` },
			effectiveDateTime: now,
			valueCodeableConcept: {
				coding: [
					{
						system: tobaccoCoding.system,
						code: tobaccoCoding.code,
						...(tobaccoCoding.display
							? { display: tobaccoCoding.display }
							: {}),
					},
				],
			},
		});
	}

	// Alcohol use
	const alcoholCoding = getAnswerCoding(items, "anamnesis.social.alcohol");
	if (alcoholCoding?.code) {
		observations.push({
			resourceType: "Observation",
			status: "final",
			category: socialHistoryCategory,
			code: {
				coding: [
					{
						system: "http://loinc.org",
						code: "68518-0",
						display: "How often do you have a drink containing alcohol",
					},
				],
			},
			subject: { reference: `Patient/${patientId}` },
			effectiveDateTime: now,
			valueCodeableConcept: {
				coding: [
					{
						system: alcoholCoding.system,
						code: alcoholCoding.code,
						...(alcoholCoding.display
							? { display: alcoholCoding.display }
							: {}),
					},
				],
			},
		});
	}

	// Exercise days
	const exerciseDays = getAnswerInteger(
		items,
		"anamnesis.social.exercise.days",
	);
	if (exerciseDays !== undefined) {
		observations.push({
			resourceType: "Observation",
			status: "final",
			category: socialHistoryCategory,
			code: {
				coding: [
					{
						system: "http://loinc.org",
						code: "89555-7",
						display: "Days per week of moderate to vigorous exercise",
					},
				],
			},
			subject: { reference: `Patient/${patientId}` },
			effectiveDateTime: now,
			valueInteger: exerciseDays,
		});
	}

	// Exercise minutes
	const exerciseMinutes = getAnswerInteger(
		items,
		"anamnesis.social.exercise.minutes",
	);
	if (exerciseMinutes !== undefined) {
		observations.push({
			resourceType: "Observation",
			status: "final",
			category: socialHistoryCategory,
			code: {
				coding: [
					{
						system: "http://loinc.org",
						code: "68516-4",
						display:
							"Minutes of moderate to strenuous exercise on exercise days",
					},
				],
			},
			subject: { reference: `Patient/${patientId}` },
			effectiveDateTime: now,
			valueInteger: exerciseMinutes,
		});
	}

	// Drug use
	const drugCoding = getAnswerCoding(items, "anamnesis.social.drugs");
	if (drugCoding?.code) {
		const drugObs: any = {
			resourceType: "Observation",
			status: "final",
			category: socialHistoryCategory,
			code: {
				coding: [
					{
						system: "http://loinc.org",
						code: "74204-9",
						display: "Drug use status",
					},
				],
			},
			subject: { reference: `Patient/${patientId}` },
			effectiveDateTime: now,
			valueCodeableConcept: {
				coding: [
					{
						system: drugCoding.system,
						code: drugCoding.code,
						...(drugCoding.display ? { display: drugCoding.display } : {}),
					},
				],
			},
		};

		// Add drug types as note if current user
		const drugTypes = getAnswerString(items, "anamnesis.social.drugs.types");
		if (drugTypes) {
			drugObs.note = [{ text: drugTypes }];
		}

		observations.push(drugObs);
	}

	return observations;
}

/**
 * Extract MedicationStatement resources from medical history QR
 * Section 5: Current Medications
 */
export function extractMedications(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const medications: any[] = [];
	const now = new Date().toISOString().split("T")[0];

	const medsAny = getAnswerCoding(items, "anamnesis.meds.any");
	if (medsAny?.code !== "Y") return medications;

	const medItems = findAllItems(items, "anamnesis.meds.list");
	for (const entry of medItems) {
		const name = getAnswerString(entry.item, "anamnesis.meds.list.name");
		const dose = getAnswerString(entry.item, "anamnesis.meds.list.dose");
		const frequency = getAnswerString(
			entry.item,
			"anamnesis.meds.list.frequency",
		);
		const reason = getAnswerString(entry.item, "anamnesis.meds.list.reason");
		const prescriber = getAnswerString(
			entry.item,
			"anamnesis.meds.list.prescriber",
		);

		if (!name) continue;

		// Build dosage text from dose + frequency
		const dosageParts: string[] = [];
		if (dose) dosageParts.push(dose);
		if (frequency) dosageParts.push(frequency);
		const dosageText = dosageParts.join(" ");

		const med: any = {
			resourceType: "MedicationStatement",
			status: "active",
			category: {
				coding: [
					{
						system:
							"http://terminology.hl7.org/CodeSystem/medication-statement-category",
						code: "patientspecified",
					},
				],
			},
			medicationCodeableConcept: { text: name },
			subject: { reference: `Patient/${patientId}` },
			dateAsserted: now,
		};

		if (dosageText) {
			med.dosage = [{ text: dosageText }];
		}
		if (reason) {
			med.reasonCode = [{ text: reason }];
		}
		if (prescriber) {
			med.informationSource = { display: prescriber };
		}

		medications.push(med);
	}

	return medications;
}

/**
 * Extract FamilyMemberHistory resources from medical history QR
 * Section 6: Family History
 */
export function extractFamilyHistory(
	qr: QuestionnaireResponse,
	patientId: string,
): any[] {
	const items = qr.item;
	const histories: any[] = [];

	const familyAny = getAnswerBoolean(items, "anamnesis.family.any");
	if (!familyAny) return histories;

	const familyItems = findAllItems(items, "anamnesis.family.list");
	for (const entry of familyItems) {
		const conditionCoding = getAnswerCoding(
			entry.item,
			"anamnesis.family.list.condition",
		);
		const relativeCoding = getAnswerCoding(
			entry.item,
			"anamnesis.family.list.relative",
		);
		const age = getAnswerInteger(entry.item, "anamnesis.family.list.age");

		if (!conditionCoding?.code || !relativeCoding?.code) continue;

		const fmh: any = {
			resourceType: "FamilyMemberHistory",
			status: "completed",
			patient: { reference: `Patient/${patientId}` },
			relationship: {
				coding: [
					{
						system:
							relativeCoding.system ||
							"http://terminology.hl7.org/CodeSystem/v3-RoleCode",
						code: relativeCoding.code,
						...(relativeCoding.display
							? { display: relativeCoding.display }
							: {}),
					},
				],
			},
			condition: [
				{
					code: {
						coding: [
							{
								system: conditionCoding.system,
								code: conditionCoding.code,
								...(conditionCoding.display
									? { display: conditionCoding.display }
									: {}),
							},
						],
					},
					...(age !== undefined
						? {
								onsetAge: {
									value: age,
									unit: "years",
									system: "http://unitsofmeasure.org",
									code: "a",
								},
							}
						: {}),
				},
			],
		};

		histories.push(fmh);
	}

	return histories;
}

/**
 * Extract all resources from medical-history QuestionnaireResponse
 * Returns a FHIR transaction Bundle
 */
export function extractMedicalHistory(
	qr: QuestionnaireResponse,
	patientId: string,
): ExtractionResult {
	const errors: string[] = [];
	const entries: NonNullable<Bundle["entry"]> = [];

	const extractors: [string, () => any[]][] = [
		["Allergies", () => extractAllergies(qr, patientId)],
		["Conditions", () => extractConditions(qr, patientId)],
		["Procedures", () => extractProcedures(qr, patientId)],
		["Encounters", () => extractEncounters(qr, patientId)],
		["Devices", () => extractDevices(qr, patientId)],
		["Social History", () => extractSocialHistoryObservations(qr, patientId)],
		["Medications", () => extractMedications(qr, patientId)],
		["Family History", () => extractFamilyHistory(qr, patientId)],
	];

	for (const [name, extractor] of extractors) {
		try {
			const resources = extractor();
			for (const resource of resources) {
				entries.push({
					resource,
					request: {
						method: "POST",
						url: resource.resourceType,
					},
				});
			}
		} catch (e: any) {
			errors.push(`${name} extraction failed: ${e.message}`);
		}
	}

	const bundle: Bundle = {
		resourceType: "Bundle",
		type: "transaction",
		entry: entries,
	};

	return { bundle, errors };
}
