# Stack Decision — Confirmed

## Confirmed Stack

| Layer | Confirmed choice | Reason |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | Fast SPA workflow, strict typing, full ecosystem compatibility with Recharts |
| Styling | Tailwind CSS v4 | Efficient, consistent UI styling |
| Backend | Node.js 24 + TypeScript + Express | Familiar, explicit API/service boundaries |
| Database | PostgreSQL (external `DATABASE_URL` in prod, embedded PGlite wire server when `DATABASE_URL` is omitted locally/in tests) | Genuine PostgreSQL semantics (`NUMERIC(12,2)`, partial unique indexes, `FOR UPDATE`, PL/pgSQL triggers) with zero-setup local testing |
| ORM | Prisma 6 (`@prisma/client`) | Typed data access and schema/migrations |
| Validation | Zod (`@grant-review/shared`) | Shared request boundary validation and exact decimal money normalization |
| Tests | Vitest + Supertest | Fast automated integration testing of positive and rejection paths |
| Charts | Recharts | Dashboard visualizations |
| Hosting | Free-tier deployment (Render/Vercel/Neon/Supabase ready) | Configured after local verification |

## Status

**Confirmed — 2026-12-09.**

## Decision record

- **Owner's preferred stack:** Approved proposed default stack (`everything is fine just write the code`).
- **Approved stack:** React 18 + TypeScript + Vite + Tailwind + Recharts; Node.js + TypeScript + Express + Zod + Prisma + PostgreSQL.
- **Alternatives considered:** Switching to SQLite locally (rejected to keep real PostgreSQL `NUMERIC(12,2)` and PL/pgSQL trigger semantics consistent between tests and production).
- **Why this is the fastest explainable choice:** Strict TypeScript end-to-end with thin Express routers, Prisma transactions, and embedded PGlite fallback for zero-friction local/CI test execution.
- **Date confirmed:** 2026-12-09
