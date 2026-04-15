import { APIBuilder, prettyReport } from "@atomic-ehr/codegen";

const builder = new APIBuilder()
	.throwException()
	.fromPackage("hl7.fhir.r4.core", "4.0.1")
	.localStructureDefinitions({
		package: { name: "phr.custom", version: "0.0.1" },
		path: "./fhir/definitions/custom-resources",
		dependencies: [{ name: "hl7.fhir.r4.core", version: "4.0.1" }],
	})
	.typescript({
		withDebugComment: false,
		generateProfile: true,
		openResourceTypeSet: false,
	})
	.typeSchema({
		treeShake: {
			"hl7.fhir.r4.core": {
				"http://hl7.org/fhir/StructureDefinition/Patient": {},
				"http://hl7.org/fhir/StructureDefinition/Condition": {},
				"http://hl7.org/fhir/StructureDefinition/MedicationStatement": {},
				"http://hl7.org/fhir/StructureDefinition/AllergyIntolerance": {},
				"http://hl7.org/fhir/StructureDefinition/Observation": {},
				"http://hl7.org/fhir/StructureDefinition/Procedure": {},
				"http://hl7.org/fhir/StructureDefinition/DocumentReference": {},
				"http://hl7.org/fhir/StructureDefinition/FamilyMemberHistory": {},
				"http://hl7.org/fhir/StructureDefinition/Encounter": {},
				"http://hl7.org/fhir/StructureDefinition/Practitioner": {},
				"http://hl7.org/fhir/StructureDefinition/Bundle": {},
				"http://hl7.org/fhir/StructureDefinition/OperationOutcome": {},
				"http://hl7.org/fhir/StructureDefinition/Questionnaire": {},
				"http://hl7.org/fhir/StructureDefinition/QuestionnaireResponse": {},
				"http://hl7.org/fhir/StructureDefinition/Consent": {},
				"http://hl7.org/fhir/StructureDefinition/Device": {},
				"http://hl7.org/fhir/StructureDefinition/Composition": {},
				"http://hl7.org/fhir/StructureDefinition/Communication": {},
				"http://hl7.org/fhir/StructureDefinition/CommunicationRequest": {},
			},
			"phr.custom": {
				"http://phr.health/fhir/StructureDefinition/PhrUser": {},
			},
		},
	})
	.outputTo("./src/fhir-types")
	.cleanOutput(true);

const report = await builder.generate();
console.log(prettyReport(report));
if (!report.success) process.exit(1);
