#!/usr/bin/env bun

/**
 * Seed demo data — creates sample patients, health records, consultations.
 * Run after Aidbox is up and init-bundle is loaded.
 *
 * Usage: bun scripts/seed-demo-data.ts
 *
 * Requires a PhrUser to exist (login via Google OAuth first).
 * Pass user ID as argument, or it will use the first PhrUser found.
 */

const AIDBOX_URL = process.env.AIDBOX_URL || "http://localhost:8080";

function getAuth(): string {
	const content = Bun.file("./docker-compose.yml").text();
	return content.then((c) => {
		const match = c.match(/BOX_ROOT_CLIENT_SECRET:\s*(.+)/);
		return `Basic ${btoa(`root:${match?.[1]?.trim() ?? ""}`)}`;
	});
}

async function fhir(
	method: string,
	path: string,
	body?: unknown,
): Promise<Record<string, unknown>> {
	const auth = await getAuth();
	const res = await fetch(`${AIDBOX_URL}/fhir${path}`, {
		method,
		headers: {
			Authorization: auth,
			"Content-Type": "application/fhir+json",
		},
		body: body ? JSON.stringify(body) : undefined,
	});
	if (!res.ok) {
		const text = await res.text();
		throw new Error(`${method} ${path} failed: ${res.status} ${text.slice(0, 200)}`);
	}
	return res.json() as Promise<Record<string, unknown>>;
}

async function create(resource: Record<string, unknown>): Promise<Record<string, unknown>> {
	return fhir("POST", `/${resource.resourceType}`, resource);
}

// ---- Main ----

console.log("Seeding demo data...\n");

// Find or use provided user
const userId = process.argv[2];
let user: Record<string, unknown>;

if (userId) {
	user = await fhir("GET", `/PhrUser/${userId}`);
} else {
	const bundle = await fhir("GET", "/PhrUser?_count=1");
	const entries = (bundle.entry as Array<{ resource: Record<string, unknown> }>) ?? [];
	if (entries.length === 0) {
		console.log("No PhrUser found. Please login via Google OAuth first, then run this script.");
		process.exit(1);
	}
	user = entries[0]!.resource;
}

console.log(`Using user: ${user.username} (${user.id})\n`);

// ---- Create Patients ----

console.log("Creating patients...");

const mainPatient = await create({
	resourceType: "Patient",
	active: true,
	name: [{ given: ["Alex"], family: "Johnson" }],
	gender: "male",
	birthDate: "1988-03-15",
	telecom: [
		{ system: "phone", value: "+1 (555) 123-4567" },
		{ system: "email", value: "alex.johnson@example.com" },
	],
	address: [
		{
			line: ["742 Evergreen Terrace"],
			city: "Springfield",
			state: "IL",
			postalCode: "62704",
			country: "US",
		},
	],
});
console.log(`  Created: Alex Johnson (${mainPatient.id})`);

const spouse = await create({
	resourceType: "Patient",
	active: true,
	name: [{ given: ["Sarah"], family: "Johnson" }],
	gender: "female",
	birthDate: "1990-07-22",
	telecom: [
		{ system: "phone", value: "+1 (555) 123-4568" },
		{ system: "email", value: "sarah.johnson@example.com" },
	],
});
console.log(`  Created: Sarah Johnson (${spouse.id})`);

// ---- Link patients to user ----

console.log("\nLinking patients to user...");

const extensions = [
	...((user.extension as Array<Record<string, unknown>>) ?? []),
	{
		url: "urn:oid:phr:patient-link",
		extension: [
			{ url: "resource", valueReference: { reference: `Patient/${mainPatient.id}` } },
			{ url: "isPrimary", valueBoolean: true },
			{ url: "relationship", valueCode: "self" },
		],
	},
	{
		url: "urn:oid:phr:patient-link",
		extension: [
			{ url: "resource", valueReference: { reference: `Patient/${spouse.id}` } },
			{ url: "isPrimary", valueBoolean: false },
			{ url: "relationship", valueCode: "family" },
		],
	},
];

await fhir("PUT", `/PhrUser/${user.id}`, { ...user, extension: extensions });
console.log("  Linked Alex (self, primary) and Sarah (family)");

// ---- Health Records for Alex ----

console.log("\nCreating health records for Alex...");

await create({
	resourceType: "Condition",
	subject: { reference: `Patient/${mainPatient.id}` },
	code: { text: "Essential Hypertension" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }],
	},
	onsetDateTime: "2020-06-15",
	recordedDate: "2020-06-15",
});
console.log("  + Condition: Essential Hypertension (active)");

await create({
	resourceType: "Condition",
	subject: { reference: `Patient/${mainPatient.id}` },
	code: { text: "Type 2 Diabetes Mellitus" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }],
	},
	onsetDateTime: "2022-01-10",
	recordedDate: "2022-01-10",
});
console.log("  + Condition: Type 2 Diabetes (active)");

await create({
	resourceType: "Condition",
	subject: { reference: `Patient/${mainPatient.id}` },
	code: { text: "Seasonal Allergic Rhinitis" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "inactive" }],
	},
	onsetDateTime: "2015-04-01",
	recordedDate: "2015-04-01",
});
console.log("  + Condition: Allergic Rhinitis (inactive)");

await create({
	resourceType: "MedicationStatement",
	subject: { reference: `Patient/${mainPatient.id}` },
	status: "active",
	medicationCodeableConcept: { text: "Lisinopril" },
	dosage: [{ text: "10mg once daily" }],
	effectiveDateTime: "2020-06-15",
	dateAsserted: "2020-06-15",
});
console.log("  + Medication: Lisinopril 10mg");

await create({
	resourceType: "MedicationStatement",
	subject: { reference: `Patient/${mainPatient.id}` },
	status: "active",
	medicationCodeableConcept: { text: "Metformin" },
	dosage: [{ text: "500mg twice daily" }],
	effectiveDateTime: "2022-01-10",
	dateAsserted: "2022-01-10",
});
console.log("  + Medication: Metformin 500mg");

await create({
	resourceType: "MedicationStatement",
	subject: { reference: `Patient/${mainPatient.id}` },
	status: "active",
	medicationCodeableConcept: { text: "Atorvastatin" },
	dosage: [{ text: "20mg at bedtime" }],
	effectiveDateTime: "2021-03-20",
	dateAsserted: "2021-03-20",
});
console.log("  + Medication: Atorvastatin 20mg");

await create({
	resourceType: "AllergyIntolerance",
	patient: { reference: `Patient/${mainPatient.id}` },
	code: { text: "Penicillin" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", code: "active" }],
	},
	reaction: [{ manifestation: [{ text: "Hives and skin rash" }], severity: "moderate" }],
	recordedDate: "2010-05-20",
});
console.log("  + Allergy: Penicillin (moderate — hives)");

await create({
	resourceType: "AllergyIntolerance",
	patient: { reference: `Patient/${mainPatient.id}` },
	code: { text: "Sulfa Drugs" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", code: "active" }],
	},
	reaction: [{ manifestation: [{ text: "Difficulty breathing" }], severity: "severe" }],
	recordedDate: "2012-08-15",
});
console.log("  + Allergy: Sulfa Drugs (severe — breathing difficulty)");

// ---- Health Records for Sarah ----

console.log("\nCreating health records for Sarah...");

await create({
	resourceType: "Condition",
	subject: { reference: `Patient/${spouse.id}` },
	code: { text: "Asthma" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }],
	},
	onsetDateTime: "2005-09-01",
	recordedDate: "2005-09-01",
});
console.log("  + Condition: Asthma (active)");

await create({
	resourceType: "MedicationStatement",
	subject: { reference: `Patient/${spouse.id}` },
	status: "active",
	medicationCodeableConcept: { text: "Albuterol Inhaler" },
	dosage: [{ text: "2 puffs as needed" }],
	effectiveDateTime: "2005-09-01",
	dateAsserted: "2005-09-01",
});
console.log("  + Medication: Albuterol Inhaler");

await create({
	resourceType: "AllergyIntolerance",
	patient: { reference: `Patient/${spouse.id}` },
	code: { text: "Latex" },
	clinicalStatus: {
		coding: [{ system: "http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical", code: "active" }],
	},
	reaction: [{ manifestation: [{ text: "Contact dermatitis" }], severity: "mild" }],
	recordedDate: "2018-02-10",
});
console.log("  + Allergy: Latex (mild)");

// ---- Consultation for Alex ----

console.log("\nCreating consultation for Alex...");

const now = new Date().toISOString();
const consultation = await create({
	resourceType: "CommunicationRequest",
	status: "active",
	subject: { reference: `Patient/${mainPatient.id}` },
	requester: { reference: `Patient/${mainPatient.id}` },
	authoredOn: now,
	reasonCode: [{ text: "Blood pressure readings higher than usual" }],
	extension: [{ url: "urn:oid:phr:last-message-at", valueDateTime: now }],
});
console.log(`  Created consultation: ${consultation.id}`);

await create({
	resourceType: "Communication",
	status: "completed",
	basedOn: [{ reference: `CommunicationRequest/${consultation.id}` }],
	subject: { reference: `Patient/${mainPatient.id}` },
	sent: new Date(Date.now() - 3600000).toISOString(),
	payload: [{ contentString: "Hi, I've been monitoring my blood pressure at home and it's been consistently around 150/95 for the past week. I'm taking my Lisinopril as prescribed. Should I be concerned?" }],
	category: [{ coding: [{ system: "urn:oid:phr:sender-type", code: "patient" }] }],
});
console.log("  + Message from patient");

await create({
	resourceType: "Communication",
	status: "completed",
	basedOn: [{ reference: `CommunicationRequest/${consultation.id}` }],
	subject: { reference: `Patient/${mainPatient.id}` },
	sent: new Date(Date.now() - 1800000).toISOString(),
	payload: [{ contentString: "Thank you for monitoring your blood pressure. Those readings are indeed elevated. Let's schedule a follow-up to review your medication. In the meantime, please continue taking Lisinopril and try to reduce sodium intake. If you experience headaches, dizziness, or chest pain, seek immediate care." }],
	category: [{ coding: [{ system: "urn:oid:phr:sender-type", code: "practitioner" }] }],
});
console.log("  + Response from practitioner");

await create({
	resourceType: "Communication",
	status: "completed",
	basedOn: [{ reference: `CommunicationRequest/${consultation.id}` }],
	subject: { reference: `Patient/${mainPatient.id}` },
	sent: new Date(Date.now() - 900000).toISOString(),
	payload: [{ contentString: "Thank you, doctor. I'll watch my sodium intake. When would be a good time for the follow-up?" }],
	category: [{ coding: [{ system: "urn:oid:phr:sender-type", code: "patient" }] }],
});
console.log("  + Reply from patient");

// ---- Document for Alex ----

console.log("\nCreating sample document for Alex...");

const doc = await create({
	resourceType: "DocumentReference",
	status: "current",
	subject: { reference: `Patient/${mainPatient.id}` },
	date: "2025-03-10T10:00:00Z",
	content: [
		{
			attachment: {
				contentType: "text/plain",
				title: "Blood Work Results - March 2025",
			},
		},
	],
	extension: [
		{ url: "urn:oid:phr:doc-status", valueCode: "completed" },
		{ url: "urn:oid:phr:doc-name", valueString: "Blood Work Results - March 2025" },
		{
			url: "urn:oid:phr:doc-summary",
			valueString:
				"The blood work results show HbA1c at 7.2% (slightly above target of 7.0%), indicating moderately controlled diabetes. Fasting glucose is 142 mg/dL. Lipid panel shows total cholesterol 210 mg/dL, LDL 130 mg/dL (borderline high), HDL 45 mg/dL, and triglycerides 180 mg/dL. Kidney function tests (BUN and creatinine) are within normal range. Liver enzymes are normal.\n\nRecommendations include continuing current medications with possible Metformin dose adjustment to improve glycemic control. A follow-up lipid panel in 3 months is recommended to assess the effectiveness of Atorvastatin. Dietary counseling for diabetes management and cardiovascular risk reduction is advised.",
		},
	],
});
console.log(`  Created document: ${doc.id}`);

// ---- Patient Summary for Alex ----

console.log("\nCreating patient summary for Alex...");

function wrapDiv(text: string): string {
	const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	return `<div xmlns="http://www.w3.org/1999/xhtml">${escaped}</div>`;
}

await create({
	resourceType: "Composition",
	status: "preliminary",
	type: {
		coding: [{ system: "http://loinc.org", code: "60591-5", display: "Patient summary Document" }],
	},
	subject: { reference: `Patient/${mainPatient.id}` },
	date: now,
	author: [{ display: "System" }],
	title: "Patient Summary",
	section: [
		{
			title: "Active Problems",
			code: { coding: [{ system: "http://loinc.org", code: "11450-4", display: "Active Problems" }] },
			text: { status: "additional", div: wrapDiv("Essential hypertension diagnosed in 2020, currently managed with Lisinopril. Type 2 diabetes mellitus diagnosed in 2022, managed with Metformin. Recent BP readings trending higher — under monitoring.") },
		},
		{
			title: "Medications",
			code: { coding: [{ system: "http://loinc.org", code: "10160-0", display: "Medications" }] },
			text: { status: "additional", div: wrapDiv("Lisinopril 10mg daily for hypertension. Metformin 500mg twice daily for diabetes. Atorvastatin 20mg at bedtime for cholesterol management. All medications well-tolerated, no reported side effects.") },
		},
		{
			title: "Allergies",
			code: { coding: [{ system: "http://loinc.org", code: "48765-2", display: "Allergies" }] },
			text: { status: "additional", div: wrapDiv("Penicillin — moderate reaction (hives and skin rash). Sulfa drugs — severe reaction (difficulty breathing). Alternative antibiotics should be used. Patient carries this information on a medical alert card.") },
		},
		{
			title: "Past Medical History",
			code: { coding: [{ system: "http://loinc.org", code: "11348-0", display: "Past Medical History" }] },
			text: { status: "generated", div: wrapDiv("TODO: Review patient data and add clinical summary.") },
		},
		{
			title: "Social History",
			code: { coding: [{ system: "http://loinc.org", code: "29762-2", display: "Social History" }] },
			text: { status: "generated", div: wrapDiv("TODO: Review patient data and add clinical summary.") },
		},
		{
			title: "Family History",
			code: { coding: [{ system: "http://loinc.org", code: "10157-6", display: "Family History" }] },
			text: { status: "generated", div: wrapDiv("TODO: Review patient data and add clinical summary.") },
		},
	],
});
console.log("  Created patient summary with 3 filled sections");

// ---- Done ----

console.log("\n--- Demo data seeded successfully! ---");
console.log(`\nPatients:`);
console.log(`  Alex Johnson (self, primary): ${mainPatient.id}`);
console.log(`  Sarah Johnson (family):       ${spouse.id}`);
console.log(`\nLog out and log back in to refresh your session with the new patient links.`);
