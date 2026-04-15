# CLAUDE.md

## Project

Open-source Personal Health Record (PHR) app. Bun server + Vite React SPA + Aidbox FHIR backend.

## First-Time Setup (important order!)

```bash
# 1. Install dependencies
bun install

# 2. Create .env from example
cp .env.example .env
# Edit .env — at minimum set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET

# 3. Build init-bundle BEFORE starting Docker (Aidbox mounts it as a volume)
bun build:init-bundle

# 4. Start Docker (Aidbox + PostgreSQL)
docker compose up -d

# 5. Activate Aidbox license — open http://localhost:8080 in browser and follow prompts

# 6. Wait for Aidbox to be healthy
curl -f http://localhost:8080/health  # retry until 200

# 7. Upload init bundle + run migrations
bun upload:init-bundle
bun migrate up

# 8. Start dev servers (two terminals)
bun dev:server    # Terminal 1: API server on :3335
bun dev           # Terminal 2: Vite dev server on :5173

# Open http://localhost:5173
```

### Common Setup Issues

- **init-bundle.json must exist before `docker compose up`** — Aidbox mounts it as a volume. If Docker creates it as a directory, remove it: `rm -rf init-bundle.json && bun build:init-bundle`
- **Aidbox returns 302** — License not activated. Open http://localhost:8080 in browser.
- **upload:init-bundle fails with "Failed to parse JSON"** — Aidbox license not activated (returns HTML instead of JSON). Open http://localhost:8080 and activate.
- **Login doesn't work** — Google OAuth credentials not set in `.env`. You need `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- **After creating a patient, can't access their chart** — Stale session. Log out and log back in, or the app auto-updates sessions for new patients.

## Architecture

- **Bun server** (`server/`) — API routes, auth (Google OAuth), session management, serves built React SPA
- **React SPA** (`src/`) — Vite-built client with `@health-samurai/react-components` design system
- **Aidbox** — FHIR R4 server (PostgreSQL-backed), configured via docker-compose on port 8080
- **FHIR definitions** (`fhir/definitions/`) — access policies, custom resources, search parameters
- **Init bundle** — built from FHIR definitions, loaded into Aidbox on startup

### Dev vs Production

| Mode | What to run | URL |
|---|---|---|
| Development | `bun dev` (Vite :5173) + `bun dev:server` (Bun :3335) | http://localhost:5173 |
| Production | `bun build && bun start` | http://localhost:3335 |

In dev, Vite proxies `/api` and `/auth` to the Bun server. In production, Bun serves everything.

## Commands

```bash
# Development (run both in separate terminals)
bun dev              # Vite dev server (port 5173, proxies /api /auth to :3335)
bun dev:server       # Bun server with hot reload (port 3335)

# Production
bun build            # Build React SPA to dist/
bun start             # Start Bun server (serves dist/ + API)

# Code quality
bun typecheck        # Type-check
bun lint:check       # Lint with Biome
bun lint:fix         # Auto-fix lint issues

# Infrastructure
docker compose up -d                # Start Aidbox + PostgreSQL
bun build:init-bundle              # Build FHIR init bundle
bun upload:init-bundle             # Upload init bundle to Aidbox
bun migrate up                     # Run database migrations
bun migrate down                   # Rollback last migration
```

## FHIR Types

Generated via `@atomic-ehr/codegen` into `src/fhir-types/`. Use the `/generate-types` skill to add new resources.

```bash
bun generate-types
```

Edit `scripts/generate-types.ts` to configure which resources to include.

## Aidbox Client

`@health-samurai/aidbox-client` provides a typed FHIR client with `Result<T, E>` error handling.

Server-side client in `server/aidbox.ts` uses JWT auth with AsyncLocalStorage for user context.

## Authentication

Google OAuth via `server/routes/auth.ts`. Sessions stored in PostgreSQL (`phr.user_sessions`).

SPA reads auth state via `GET /auth/me` and uses CSRF token from cookie for mutations.

## Roles

Three roles: `patient`, `practitioner`, `admin`. Stored in PhrUser.roles. Pipeline guards enforce access at `/api/admin/*` and `/api/practitioner/*`. Patient access enforced via `patientIds` in session.

## Custom FHIR Resources

- **PhrUser** — application user (email, username, roles, googleId, avatar, patient/practitioner links via extensions)

## Security Middleware

Request pipeline in `server/middleware/pipeline.ts`:
1. Auth guard (session required for /api/*)
2. CSRF guard (double-submit cookie for mutations)
3. Patient access guard (/api/patients/:id — checks user.patientIds)
4. Admin guard (/api/admin/*)
5. Practitioner guard (/api/practitioner/*)

## Components

All UI components are imported from `@health-samurai/react-components`.

Use the `/hs:react-components` skill to look up component props, usage examples, and design tokens.

## Shared Utilities

- `server/helpers.ts` — jsonResponse, jsonError, toFhirDate, sanitizeText, validateEnum
- `src/lib/patient-utils.ts` — getDisplayName, getAge, getInitials, getPhone, statusVariant
- `src/lib/auth.ts` — apiFetch (with CSRF), fetchAuthUser, getCsrfToken, logout
- `src/components/patient-chart/` — extracted chart sections (HealthSection, DocumentsSection, ConsultationsSection, SummarySection, CopilotSection)
