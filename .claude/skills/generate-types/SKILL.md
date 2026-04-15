---
name: generate-types
description: Generate or update FHIR types using @atomic-ehr/codegen with tree-shaking. Supports adding new resource types and custom StructureDefinitions.
argument-hint: "[resource type to add, e.g. 'Questionnaire']"
user-invocable: true
allowed-tools:
  - Read
  - Edit
  - Write
  - Bash
---

## How to add a new FHIR resource type

1. `Read` `scripts/generate-types.ts`
2. Add the StructureDefinition URL to the `treeShake` section under the appropriate package:
   - **Standard FHIR R4 resources** → `"hl7.fhir.r4.core"` using `"http://hl7.org/fhir/StructureDefinition/{ResourceType}": {}`
   - **Custom resources** → `"phr.custom"` using the canonical URL from the StructureDefinition JSON in `fhir/definitions/custom-resources/`
3. Run: `bun run generate-types`
4. Update imports in code to use the generated type from `src/fhir-types/`

## How to add a custom resource

1. Create a StructureDefinition JSON file in `fhir/definitions/custom-resources/`
2. Add its canonical URL to `treeShake["phr.custom"]` in `scripts/generate-types.ts`
3. Run: `bun run generate-types`
4. Also add it to `fhir/definitions/access-control/02-access-policy.json` resource type list
5. Rebuild and upload init bundle: `bun run build:init-bundle && bun run upload:init-bundle`

## Current configuration

**Script:** `scripts/generate-types.ts`
**Output:** `src/fhir-types/`
**Runner:** `bun run generate-types`

### Packages loaded

| Package | Version | Description |
|---------|---------|-------------|
| `hl7.fhir.r4.core` | `4.0.1` | FHIR R4 base resources |
| `phr.custom` | `0.0.1` | Local custom resources from `fhir/definitions/custom-resources/` |

### Currently generated resource types

**FHIR R4 (`hl7.fhir.r4.core`):**
- Patient, Condition, MedicationStatement, AllergyIntolerance
- Observation, Procedure, DocumentReference
- FamilyMemberHistory, Encounter
- Questionnaire, QuestionnaireResponse, Consent, Device, Composition
- Bundle, OperationOutcome

**Custom (`phr.custom`):**
- PhrUser

### Import patterns

```typescript
// FHIR R4 resources
import type { Patient } from "../fhir-types/hl7-fhir-r4-core/Patient";
import type { Bundle } from "../fhir-types/hl7-fhir-r4-core/Bundle";
import type { Condition } from "../fhir-types/hl7-fhir-r4-core/Condition";

// Custom resources
import type { PhrUser } from "../fhir-types/phr-custom/PhrUser";

// Type guards
import { isPatient } from "../fhir-types/hl7-fhir-r4-core/Patient";
import { isPhrUser } from "../fhir-types/phr-custom/PhrUser";

// Barrel import
import type { Patient, Condition, Bundle } from "../fhir-types/hl7-fhir-r4-core";
```

### Common FHIR R4 StructureDefinition URLs (for reference)

```
http://hl7.org/fhir/StructureDefinition/Patient
http://hl7.org/fhir/StructureDefinition/Encounter
http://hl7.org/fhir/StructureDefinition/Observation
http://hl7.org/fhir/StructureDefinition/Condition
http://hl7.org/fhir/StructureDefinition/Procedure
http://hl7.org/fhir/StructureDefinition/MedicationRequest
http://hl7.org/fhir/StructureDefinition/MedicationStatement
http://hl7.org/fhir/StructureDefinition/DiagnosticReport
http://hl7.org/fhir/StructureDefinition/AllergyIntolerance
http://hl7.org/fhir/StructureDefinition/Immunization
http://hl7.org/fhir/StructureDefinition/DocumentReference
http://hl7.org/fhir/StructureDefinition/FamilyMemberHistory
http://hl7.org/fhir/StructureDefinition/Questionnaire
http://hl7.org/fhir/StructureDefinition/QuestionnaireResponse
http://hl7.org/fhir/StructureDefinition/Bundle
http://hl7.org/fhir/StructureDefinition/OperationOutcome
```
