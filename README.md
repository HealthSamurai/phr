# PHR - Personal Health Record

Open-source Personal Health Record application built on FHIR. Bun server + React SPA + [Aidbox](https://www.health-samurai.io/aidbox) FHIR backend.

Built with [Claude Code](https://claude.ai/claude-code) as an example of agentic AI-assisted development on top of the FHIR standard.

## Features

- **Patient Management** - Multi-patient support with relationship types (self, family, caregiver, guardian)
- **Health Records** - Problems, medications, allergies with full CRUD
- **Extended Records** - Social history, surgical history, hospitalizations, devices, family history
- **Medical Documents** - Upload with AI-powered summarization (OpenAI GPT-4o)
- **Questionnaire Forms** - FHIR SDC-compliant intake and medical history forms via [@formbox/renderer](https://github.com/HealthSamurai/formbox-renderer)
- **Consultations** - Patient-practitioner messaging with real-time chat
- **AI Copilot** - Chat assistant with patient context (conditions, medications, allergies, document summaries)
- **Patient Summary** - LOINC-coded Composition resource with editable narrative sections
- **Role-Based Access** - Patient, Practitioner, Admin roles with pipeline-level security guards
- **Google OAuth** - Authentication via Google accounts

## Tech Stack

| Layer | Technology |
|---|---|
| **Server** | [Bun](https://bun.sh) with custom HTTP router |
| **Frontend** | React 19 + [TanStack Router](https://tanstack.com/router) + [TanStack Query](https://tanstack.com/query) |
| **UI Components** | [@health-samurai/react-components](https://github.com/HealthSamurai/aidbox-ts-sdk) (shadcn-based design system) |
| **Styling** | Tailwind CSS 4 |
| **FHIR Server** | [Aidbox](https://www.health-samurai.io/aidbox) (FHIR R4) |
| **Database** | PostgreSQL 18 (pgvector) |
| **FHIR Types** | [@atomic-ehr/codegen](https://github.com/atomic-ehr/codegen) (tree-shaken TypeScript types) |
| **Forms** | [@formbox/renderer](https://github.com/HealthSamurai/formbox-renderer) (FHIR SDC questionnaires) |
| **AI** | OpenAI GPT-4o (document summaries, copilot chat) |
| **Auth** | Google OAuth 2.0 + session cookies |
| **Linting** | [Biome](https://biomejs.dev) |

## Architecture

```
Browser (React SPA)
    |
    +-- Vite dev server (:5173) --- proxies /api, /auth --->+
    |                                                       |
    +------- production: served from dist/ ---------------->+
                                                            |
                                                     Bun Server (:3335)
                                                            |
                                                  +----+----+----+
                                                  |    |    |    |
                                                Auth  API  FHIR  Static
                                                  |    |  Client  Files
                                                  |    |    |
                                                  +----+----+
                                                       |
                                                  Aidbox (:8080)
                                                       |
                                                  PostgreSQL (:5433)
```

### Server Middleware Pipeline

Every API request passes through:

1. **Auth Guard** - Session cookie validation for `/api/*`
2. **CSRF Guard** - Double-submit cookie check for mutations
3. **Patient Access Guard** - Ensures user has access to requested patient
4. **Admin Guard** - Role check for `/api/admin/*`
5. **Practitioner Guard** - Role check for `/api/practitioner/*`

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) (v1.3+)
- [Docker](https://www.docker.com/) (for Aidbox + PostgreSQL)
- [pnpm](https://pnpm.io/) (for package management)
- Google OAuth credentials (from [Google Cloud Console](https://console.cloud.google.com/apis/credentials))
- OpenAI API key (optional, for document summaries and copilot)

### Setup

```bash
# Clone and install
git clone <repo-url>
cd phr
pnpm install

# Configure environment
cp .env.example .env
# Edit .env with your Google OAuth and OpenAI credentials

# Start infrastructure
docker compose up -d

# Wait for Aidbox to be healthy (~30s)
curl -f http://localhost:8080/health

# Initialize FHIR server
AIDBOX_CLIENT_SECRET=<your-secret> pnpm build:init-bundle
pnpm upload:init-bundle

# Run database migrations
pnpm migrate up

# Generate FHIR types
pnpm generate-types
```

### Development

```bash
# Terminal 1: Bun API server (hot reload)
bun dev:server

# Terminal 2: Vite dev server (HMR)
bun dev

# Open http://localhost:5173
```

### Production

```bash
pnpm build    # Build React SPA
bun start     # Serve everything from Bun
# Open http://localhost:3335
```

## Commands

```bash
# Development
bun dev              # Vite dev server (port 5173)
bun dev:server       # Bun API server with --watch (port 3335)

# Build & Run
pnpm build           # Build React SPA to dist/
bun start            # Production server

# Code Quality
pnpm typecheck       # TypeScript type checking
pnpm lint:check      # Biome linter
pnpm lint:fix        # Auto-fix lint issues

# FHIR & Infrastructure
pnpm generate-types           # Generate FHIR R4 TypeScript types
pnpm build:init-bundle        # Build FHIR init bundle from definitions
pnpm upload:init-bundle       # Upload init bundle to Aidbox
pnpm migrate up               # Run database migrations
pnpm migrate down             # Rollback last migration
```

## Project Structure

```
phr/
+-- server/                    # Bun server (API, auth, middleware)
|   +-- index.ts               # Entry point: Bun.serve()
|   +-- router.ts              # HTTP router with :param matching
|   +-- helpers.ts             # Shared response/validation helpers
|   +-- aidbox.ts              # FHIR client (Aidbox SDK + JWT auth)
|   +-- jwt.ts                 # JWT signing for Aidbox
|   +-- db.ts                  # PostgreSQL connection
|   +-- middleware/             # Auth, CSRF, session, pipeline guards
|   +-- routes/                # API route handlers
|       +-- auth.ts            # Google OAuth, /auth/me, logout
|       +-- patients.ts        # Patient CRUD + user linking
|       +-- health-record.ts   # Conditions, medications, allergies, etc.
|       +-- documents.ts       # Document upload + AI summary
|       +-- consultations.ts   # Messaging threads
|       +-- copilot.ts         # AI chat with patient context (SSE)
|       +-- summary.ts         # Patient summary (Composition)
|       +-- questionnaire.ts   # Intake form + medical history
|       +-- admin.ts           # User management, practitioner setup
|       +-- practitioner.ts    # Practitioner-facing APIs
|
+-- src/                       # React SPA (Vite + TanStack Router)
|   +-- routes/                # File-based routing
|   |   +-- _app/              # Authenticated layout routes
|   |   |   +-- patients.tsx              # Patient list
|   |   |   +-- patients_.$patientId.tsx  # Patient chart (tabbed)
|   |   |   +-- profile.tsx              # User profile
|   |   |   +-- intake-form.tsx          # Formbox questionnaire
|   |   |   +-- medical-history.tsx      # Medical history form
|   |   |   +-- admin/users.tsx          # Admin user management
|   |   |   +-- practitioner/            # Practitioner pages
|   |   +-- login.tsx          # Login page
|   +-- components/
|   |   +-- app-sidebar.tsx    # Role-aware sidebar navigation
|   |   +-- app-layout.tsx     # Authenticated layout wrapper
|   |   +-- patient-chart/     # Extracted chart section components
|   +-- lib/
|   |   +-- auth.ts            # Client auth utilities (CSRF, fetch)
|   |   +-- patient-utils.ts   # Shared display helpers
|   +-- fhir-types/            # Generated FHIR R4 TypeScript types
|
+-- fhir/definitions/          # FHIR resource definitions
|   +-- access-control/        # TokenIntrospector, Client, AccessPolicy
|   +-- custom-resources/      # PhrUser StructureDefinition
|   +-- search-parameters/     # Custom SearchParameters
|   +-- questionnaires/        # Intake + medical history questionnaires
|
+-- migrations/                # PostgreSQL migrations (session table)
+-- scripts/                   # Build, generate, migrate scripts
+-- docker-compose.yml         # Aidbox + PostgreSQL
```

## FHIR Resources Used

| Resource | Purpose |
|---|---|
| Patient | Patient demographics |
| Condition | Problems / diagnoses |
| MedicationStatement | Current medications |
| AllergyIntolerance | Allergies and reactions |
| Observation | Social history (tobacco, alcohol, exercise) |
| Procedure | Surgical history |
| Encounter | Hospitalizations |
| Device | Implanted devices |
| FamilyMemberHistory | Family medical history |
| DocumentReference | Uploaded medical documents |
| Composition | Patient summary with LOINC sections |
| CommunicationRequest | Consultation threads |
| Communication | Consultation messages |
| Questionnaire | SDC-compliant form definitions |
| QuestionnaireResponse | Completed form submissions |
| Consent | Patient consents |
| Practitioner | Healthcare providers |
| PhrUser (custom) | Application user with roles and patient links |

## Claude Code Integration

This project includes Claude Code skill definitions in `.claude/skills/`:

- **`generate-types`** - Generate FHIR TypeScript types with tree-shaking
- **`hs-react-components`** - Look up Health Samurai design system components

These skills allow Claude Code to assist with FHIR type generation and UI development using the correct component APIs.

## License

MIT - see [LICENSE](LICENSE)
