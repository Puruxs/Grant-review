# Architecture

## Status
Implemented and verified against the modular monolith design.

## Moving pieces
- **Web client (`apps/web`)**: React 18 + TypeScript + Vite + Tailwind CSS + Recharts SPA (`src/pages/*`, `src/auth/AuthContext.tsx`, `src/api/client.ts`). Communicates exclusively over `/api/*` using JSON and CSV endpoints.
- **API (`apps/api`)**: Node.js 24 + Express + TypeScript modular monolith (`src/app.ts`, `src/server.ts`). Thin route handlers validate requests using `@grant-review/shared` Zod schemas and delegate business logic to domain service modules under `src/modules/*`.
- **Shared package (`packages/shared`)**: Shared Zod request schemas, domain enums (`USER_ROLES`, `APPLICATION_STATUSES`, `DECISION_OUTCOMES`, `EVENT_TYPES`), date validation, and floating-point-free decimal currency normalization (`normalizeDecimalMoney`).
- **Authentication/session mechanism**: `scrypt` salted password hashes (`node:crypto`) and signed JWTs delivered via both `HttpOnly` cookie (`auth_token`) and `Authorization: Bearer` header (`src/middleware/auth.ts`).
- **Database (`apps/api/prisma`)**: PostgreSQL accessed via Prisma 6 (`@prisma/client`). When `DATABASE_URL` is provided, Prisma connects to external PostgreSQL; when `DATABASE_URL` is omitted locally or in Vitest (`inMemory: true`), `src/db/database.ts` boots an embedded `@electric-sql/pglite` wire-protocol server (`PGLiteSocketServer`) running `prisma/migrations/0001_init/migration.sql` so tests and local dev execute real PostgreSQL DDL, `NUMERIC(12,2)`, `FOR UPDATE` row locks, and PL/pgSQL triggers.
- **Hosting**: Packaged as a single Node service (`infra/Dockerfile`, `infra/render.yaml`) where Express serves both `/api/*` and the compiled `apps/web/dist` static bundle, eliminating cross-origin cookie issues.

## Request path: complete a review (`PUT /api/applications/:id/review`)
1. Reviewer clicks **Complete & Lock Review** on `ApplicationDetailPage.tsx`, sending `{ impactScore, feasibilityScore, budgetScore, comments, submit: true }` via `apiRequest`.
2. `createRequireAuth` verifies the JWT and loads the fresh `users` row; `requireRole('reviewer')` rejects non-reviewers with `403`.
3. `upsertReview` (`src/modules/reviews/reviews.service.ts`) validates `1–5` integer bounds and non-empty comments via `upsertReviewSchema`.
4. Inside `prisma.$transaction`:
   - Confirms the application exists and `archivedAt === null`.
   - Confirms an active `assignments` row (`removedAt === null`) exists for `(applicationId, reviewerId)`.
   - Checks `reviews` for `(applicationId, reviewerId)` and rejects with `409` if `status === 'completed'`.
   - Upserts the `reviews` row with `status = 'completed'` and `completedAt = new Date()`.
   - Appends a `review_completed` row to `application_events` via `recordApplicationEvent`.
5. `getApplicationDetail` returns the updated completed reviews list, locked `myReview`, and timeline; the UI refreshes the reviewer's active assignment counter.

## Module boundaries
- **Identity and access (`modules/auth`)**: Login, logout, current profile with active assignment count, role-filtered user listing.
- **Applications & lifecycle (`modules/applications`)**: CRUD, archive/restore, server-side search/filter/sort/pagination, strict `Submitted → Assigned → Under Review → Decided` transitions.
- **Assignments & conflicts (`modules/assignments`)**: Row-locked (`FOR UPDATE`) 5-active-assignment enforcement, due-date edits, pre-completion removals, COI declaration + auto-unassignment.
- **Reviews (`modules/reviews`)**: 1–5 criterion scoring, draft save, permanent completion lock.
- **Bulk rounds & export (`modules/rounds`)**: Per-pair round bulk assignment report and criterion CSV export.
- **Timeline/audit (`modules/events`)**: Append-only `application_events` recorder + comments endpoint.
- **Alerts (`modules/alerts`)**: Overdue detection and `due_date_snapshot` dismissal tracking.
- **Dashboard (`modules/dashboard`)**: Headline KPIs, status/round breakdowns, 8-week decided buckets, reviewer capacity table.

## Decisions not to build
- **Stretch features** (applicant portal, configurable per-round rubrics, reviewer calibration reports, email notifications, appeals) were excluded so all 10 mandatory goals could be built and verified thoroughly.
