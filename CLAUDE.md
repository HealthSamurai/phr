# CLAUDE.md

## Project

Open-source Personal Health Record (PHR) app. Bun server + Vite React SPA + Aidbox FHIR backend.

## Architecture

- **Bun server** (`server/`) — API routes, auth (Google OAuth), session management, serves built React SPA
- **React SPA** (`src/`) — Vite-built client with `@health-samurai/react-components` design system
- **Aidbox** — FHIR R4 server (PostgreSQL-backed), configured via docker-compose
- **FHIR definitions** (`fhir/definitions/`) — access policies, custom resources, search parameters
- **Init bundle** — built from FHIR definitions, loaded into Aidbox on startup

## Commands

```bash
# Development (run both in separate terminals)
bun dev              # Vite dev server (port 5173, proxies /api /auth to :3335)
bun dev:server       # Bun server with hot reload (port 3335)

# Production
pnpm build            # Build React SPA to dist/
bun start             # Start Bun server (serves dist/ + API)

# Code quality
pnpm typecheck        # Type-check
pnpm lint:check       # Lint with Biome
pnpm lint:fix         # Auto-fix lint issues

# Infrastructure
docker compose up -d                # Start Aidbox + PostgreSQL
pnpm build:init-bundle              # Build FHIR init bundle
pnpm upload:init-bundle             # Upload init bundle to Aidbox
pnpm migrate up                     # Run database migrations
pnpm migrate down                   # Rollback last migration
```

## FHIR Types

Generated via `@atomic-ehr/codegen` into `src/fhir-types/`. Use the `/generate-types` skill to add new resources.

```bash
pnpm generate-types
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
