# Decisions

## Decision 1 — 2026-12-09 — Embedded PGlite fallback vs switching from PostgreSQL to SQLite
- **Context/problem:** The local machine has Node.js 24 and PostgreSQL 19 installed without an accessible password in `.env` and without Docker, yet we wanted real PostgreSQL semantics (`NUMERIC(12,2)`, `FOR UPDATE`, PL/pgSQL triggers, partial unique indexes) in tests and local dev.
- **Chose:** Keep PostgreSQL + Prisma 6 as the sole database dialect, using `DATABASE_URL` when provided and automatically booting an embedded `@electric-sql/pglite` + `PGLiteSocketServer` (`connection_limit=1`) when `DATABASE_URL` is omitted (`apps/api/src/db/database.ts`).
- **Rejected:** Replacing PostgreSQL with SQLite locally (which would diverge on `NUMERIC`, `ILIKE`, and trigger syntax).
- **Why / trade-off:** Every integration test runs against real PostgreSQL DDL and triggers in memory with zero external dependencies, while production connects directly to Neon/Supabase via `DATABASE_URL`. Trade-off: `PGlite` runs single-connection locally (`connection_limit=1`).
- **Evidence (code, migration, test, commit):** `apps/api/src/db/database.ts`, `apps/api/prisma/migrations/0001_init/migration.sql`, commit `68f1a15`.
- **Later reversed:** No.

## Decision 2 — 2026-12-09 — Row-level locking (`FOR UPDATE`) for the 5-active-assignment limit
- **Context/problem:** Two concurrent single or bulk assignments for the same reviewer can both observe 4 active assignments and insert a 5th simultaneously, violating the 5-assignment limit.
- **Chose:** Lock the reviewer's row (`SELECT id, name, role FROM users WHERE id = $1 FOR UPDATE`) inside `prisma.$transaction` before counting active assignments and inserting (`assignReviewerInTx`).
- **Rejected:** Application-level mutexes (break across multiple processes) or optimistic retry loops without row locking.
- **Why / trade-off:** PostgreSQL serializes concurrent assignment attempts per reviewer cleanly at the DB layer without blocking unrelated reviewers.
- **Evidence (code, migration, test, commit):** `apps/api/src/modules/assignments/assignments.service.ts`, concurrent `Promise.all` test in `apps/api/tests/assignments.test.ts`, commit `8f75da9`.
- **Later reversed:** No.

## Decision 3 — 2026-12-09 — Per-pair transactions in `bulkAssignRound`
- **Context/problem:** Bulk assignment must attempt every `(application, reviewer)` pair in a funding round and return an individual `succeeded` or `refused` outcome without aborting valid pairs when one hits a COI or the 5-assignment cap.
- **Chose:** Execute each `(application, reviewer)` pair sequentially in its own `prisma.$transaction((tx) => assignReviewerInTx(...))` inside `bulkAssignRound` (`apps/api/src/modules/rounds/rounds.service.ts`).
- **Rejected:** Wrapping the entire bulk loop in one outer `prisma.$transaction` without SQL savepoints.
- **Why / trade-off:** In PostgreSQL, any SQL or constraint error inside a transaction puts the entire transaction in an aborted state until rolled back. Per-pair transactions keep valid assignments committed while capturing exact refusal reasons (`Conflict of interest` / `limit of 5`).
- **Evidence (code, migration, test, commit):** `apps/api/src/modules/rounds/rounds.service.ts`, `apps/api/tests/rounds.test.ts`, commit `37e9c81`.
- **Later reversed:** No.

## Decision 4 — 2026-12-09 — `alert_dismissals` keyed by `(assignment_id, due_date_snapshot)`
- **Context/problem:** Goal 10 requires that dismissing an overdue alert hides it, but if the due date later changes and passes again before completion, the alert must return.
- **Chose:** Separate `alert_dismissals` table with `UNIQUE (assignment_id, due_date_snapshot)` (`@db.Date`), plus deleting prior dismissals for `assignmentId` whenever `updateAssignmentDueDate` changes the due date.
- **Rejected:** A boolean `dismissed` column on `assignments`.
- **Why / trade-off:** Tying dismissal to the `due_date_snapshot` models the exact domain invariant cleanly and preserves dismissal audit timestamps (`dismissed_by`, `dismissed_at`).
- **Evidence (code, migration, test, commit):** `apps/api/prisma/migrations/0001_init/migration.sql`, `apps/api/src/modules/alerts/alerts.service.ts`, `apps/api/tests/timeline-alerts-dashboard.test.ts`, commit `6e0c760`.
- **Later reversed:** No.

## Decision 5 — 2026-12-09 — React 18 + Recharts vs React 19 + custom SVG charts (and `vite-env.d.ts` fix)
- **Context/problem:** `docs/stack-decision.md` proposed React + TypeScript + Recharts, and we also needed strict TypeScript checks (`tsc -b --noEmit`) across `apps/web`.
- **Chose:** Initially scaffolded `apps/web` with strict TypeScript and `recharts@^2.15.1` pinned to `react@^18.3.1` to match `docs/stack-decision.md`. During the initial `tsc -b --noEmit` check, `import.meta.env.VITE_API_BASE_URL` failed typechecking (`TS2339`) because `vite/client` ambient types were missing.
- **Rejected:** Casting `import.meta as any` or dropping `strict: true` in `apps/web/tsconfig.json`.
- **Why / trade-off:** Adding `apps/web/src/vite-env.d.ts` (`/// <reference types="vite/client" />`) kept strict typing intact while keeping Vite env configuration clean.
- **Evidence (code, migration, test, commit):** `apps/web/package.json`, `apps/web/src/vite-env.d.ts`, `apps/web/src/pages/DashboardPage.tsx`.
- **Later reversed:** Yes — originally omitted `vite-env.d.ts` assuming `tsconfig` defaults covered `import.meta.env`; reversed after `tsc -b --noEmit` failed on `src/api/client.ts` and added proper Vite client type declarations instead of loosening `strict`.

## Decision 6 — 2026-12-09 — Automatic unassignment upon Conflict of Interest declaration
- **Context/problem:** Goal 1 limits reviewers to viewing assigned applications, while Goals 3–5 state a declared COI blocks assignment. If an assigned reviewer declares a COI before completing their review, leaving them assigned would keep consuming one of their 5 active slots.
- **Chose:** `declareConflict` (`assignments.service.ts`) records the COI, soft-removes the active assignment (`removed_at`), deletes any uncompleted draft review, and appends both `conflict_declared` and `reviewer_removed` events to `application_events`.
- **Rejected:** Leaving the conflicted reviewer assigned until a program officer manually removes them.
- **Why / trade-off:** Immediately protects confidentiality, frees the reviewer's workload slot, and permanently blocks future single or bulk re-assignment.
- **Evidence (code, migration, test, commit):** `apps/api/src/modules/assignments/assignments.service.ts`, `apps/api/tests/assignments.test.ts`, commit `8f75da9`.
- **Later reversed:** No.
