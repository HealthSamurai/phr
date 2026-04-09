# CLAUDE.md

## Project

Vite + React + TypeScript app using `@health-samurai/react-components` design system.

## Commands

```bash
pnpm dev          # Start dev server
pnpm build        # Production build
pnpm typecheck    # Type-check
pnpm lint:check   # Lint with Biome
pnpm lint:fix     # Auto-fix lint issues
```

## FHIR Types

Generated via `@atomic-ehr/codegen` into `src/fhir-types/`.

```bash
pnpm generate-types
```

Edit `scripts/generate-types.ts` to configure which resources to include.

## Aidbox Client

`@health-samurai/aidbox-client` provides a typed FHIR client with `Result<T, E>` error handling.

## Components

All components are imported from `@health-samurai/react-components`.

Use the `/hs:react-components` skill to look up component props, usage examples, and design tokens.
