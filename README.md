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

## Screenshots

**Patient List**
![Patient List](docs/screenshots/patient-list.png)

**Patient Summary**
![Patient Summary](docs/screenshots/patient-summary.png)

**Documents with AI Summary**
![Documents](docs/screenshots/documents.png)

**Consultation Chat**
![Consultation](docs/screenshots/consultation.png)

## Architecture

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  React   │────>│   Bun    │────>│  Aidbox  │────>│ Postgres │
│   SPA    │     │  Server  │     │  (FHIR)  │     │          │
└──────────┘     └──────────┘     └──────────┘     └──────────┘
  :5173 dev        :3335            :8080            :5433
  Components       API routes       FHIR R4          Sessions
  TanStack         Auth/CSRF        Resources        Data
  Tailwind         SSE streaming    Access policies
```

## Quick Start

### Prerequisites

- [Bun](https://bun.sh) (v1.3+)
- [Docker](https://www.docker.com/)

### 1. Install & configure

```bash
git clone https://github.com/HealthSamurai/phr.git
cd phr
bun install
cp .env.example .env
```

Edit `.env` — you need **Google OAuth credentials** for login to work. Follow [Google's guide to create OAuth credentials](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred), then:

```bash
# Application type: Web application
# Authorized redirect URI: http://localhost:3335/auth/google/callback
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-your-secret
```

Optional: add `OPENAI_API_KEY` for document summaries and AI copilot.

### 2. Build init bundle & start Docker

```bash
# Build FHIR definitions FIRST (Aidbox needs this file on startup)
bun build:init-bundle

# Start Aidbox + PostgreSQL
docker compose up -d

# Open http://localhost:8080 and activate your Aidbox license
# Then wait for Aidbox to be ready:
curl -f http://localhost:8080/health   # retry until 200
```

### 3. Initialize & run

```bash
bun upload:init-bundle    # Load FHIR definitions into Aidbox
bun migrate up            # Create session table

# Start dev servers (two terminals)
bun dev:server             # API server (:3335)
bun dev                    # Vite dev server (:5173)
```

Open **http://localhost:5173** and sign in with Google.

Optionally, seed demo data (after first login):

```bash
bun seed-demo    # Creates sample patients, health records, consultations
```

### Production

```bash
bun build && bun start    # Single server at http://localhost:3335
```

### Troubleshooting

| Problem | Fix |
|---|---|
| `init-bundle.json` is a directory | `rm -rf init-bundle.json && bun build:init-bundle` — Docker created it as a volume mount. Build it before `docker compose up`. |
| Aidbox returns 302 | License not activated. Open http://localhost:8080 in browser. |
| `upload:init-bundle` fails with JSON error | Aidbox license not activated (returns HTML instead of JSON). Open http://localhost:8080 and activate. |
| Login doesn't work | `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` not set in `.env`. |
| Can't access patient after creating | Session is stale. Log out and back in. |

## Tech Stack

| Layer | Technology |
|---|---|
| **Server** | [Bun](https://bun.sh) with custom HTTP router |
| **Frontend** | React 19 + [TanStack Router](https://tanstack.com/router) |
| **UI Components** | [@health-samurai/react-components](https://github.com/HealthSamurai/aidbox-ts-sdk) |
| **FHIR Server** | [Aidbox](https://www.health-samurai.io/aidbox) (FHIR R4) |
| **Database** | PostgreSQL 18 |
| **FHIR Types** | [@atomic-ehr/codegen](https://github.com/atomic-ehr/codegen) |
| **Forms** | [@formbox/renderer](https://github.com/HealthSamurai/formbox-renderer) |
| **AI** | OpenAI GPT-4o |
| **Auth** | Google OAuth 2.0 |

## FHIR Resources

| Resource | Purpose |
|---|---|
| Patient | Patient demographics |
| Condition | Problems / diagnoses |
| MedicationStatement | Current medications |
| AllergyIntolerance | Allergies and reactions |
| Observation | Social history |
| Procedure | Surgical history |
| Encounter | Hospitalizations |
| FamilyMemberHistory | Family medical history |
| DocumentReference | Medical documents |
| Composition | Patient summary (LOINC sections) |
| CommunicationRequest | Consultation threads |
| Communication | Messages |
| Questionnaire / QuestionnaireResponse | SDC forms |
| Practitioner | Healthcare providers |
| PhrUser (custom) | App user with roles and patient links |

## Commands

```bash
bun dev                  # Vite dev server
bun dev:server           # Bun API server (hot reload)
bun build                # Build React SPA
bun start                # Production server
bun typecheck            # Type-check
bun lint:check           # Lint
bun lint:fix             # Auto-fix
bun generate-types       # Generate FHIR TypeScript types
bun build:init-bundle    # Build FHIR init bundle
bun upload:init-bundle   # Upload to Aidbox
bun migrate up/down      # Database migrations
bun seed-demo            # Seed sample patients and health records
```

## Claude Code Integration

This project includes Claude Code skill definitions in `.claude/skills/`:

- **`aidbox`** - Aidbox FHIR platform — REST API, access policies, configuration, environment variables
- **`generate-types`** - Generate FHIR TypeScript types with tree-shaking
- **`hs-react-components`** - Look up Health Samurai design system components

## License

MIT - see [LICENSE](LICENSE)
