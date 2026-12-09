# AI Prompts

## Prompt log

### 2026-12-09 — Scaffold inspection, architectural risk analysis, and phased implementation
**Tool/agent:** Antigravity (primary implementation agent)  
**Prompt actually used:**  
1. `"First, read GEMINI.md, AGENTS.md, docs/assignment-brief.md, docs/acceptance-checklist.md and docs/implementation-plan.md. Do not start generating the entire application immediately. Your first task is to: 1. Inspect the project scaffold. 2. Understand all ten mandatory assignment requirements. 3. Review the proposed technology stack. 4. Identify architectural risks and missing requirements. 5. Propose the final folder structure and database architecture. 6. Present a phased implementation plan within the 12-hour assignment budget."`  
2. `"everything is fine just write the code"`  
**What it generated:**  
- Structured inspection and 7-slice plan aligned with PostgreSQL + Prisma + Express + React/Vite/Tailwind/Recharts.  
- Incremental implementation across `packages/shared`, `apps/api`, `apps/web`, `scripts/seed.ts`, `tests/acceptance.test.ts`, and `infra/*`.  
**What was wrong / incomplete:**  
1. Initial local environment check showed `psql` and `docker` were absent from `PATH`, and the local PostgreSQL 19 service required credentials not present in `.env`. Solved by adding an embedded `@electric-sql/pglite` + `PGLiteSocketServer` fallback in `apps/api/src/db/database.ts` whenever `DATABASE_URL` is unset, preserving real PostgreSQL migrations, `NUMERIC(12,2)`, `FOR UPDATE`, and PL/pgSQL triggers.  
2. First full workspace typecheck (`npm run typecheck`) failed in `apps/web/src/api/client.ts(4,31)` with `error TS2339: Property 'env' does not exist on type 'ImportMeta'` because `apps/web/src/vite-env.d.ts` was missing.  
**What I changed or verified:**  
- Added `apps/web/src/vite-env.d.ts` (`/// <reference types="vite/client" />`), re-ran `npm run typecheck` and `npm run build` across all three workspaces, and ran all Vitest unit/integration and cross-module acceptance suites.  
**Related files/tests/commit:** `apps/api/src/db/database.ts`, `apps/web/src/vite-env.d.ts`, `apps/api/tests/*.test.ts`, `tests/acceptance.test.ts`.
