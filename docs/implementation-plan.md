# Implementation Plan

This plan records the 7 incremental vertical slices delivered across the 12-hour assignment budget.

## Delivery order

1. **Project foundation & auth** — npm workspaces (`shared`, `api`, `web`), Prisma + PostgreSQL migration, embedded PGlite test/dev wire server, Zod validation, `scrypt` + JWT auth, RBAC middleware, `auth.test.ts`.
2. **Applications & funding rounds** — `applications` + `funding_rounds` CRUD, exact `NUMERIC(12,2)` handling, archive/restore preserving review history, server-side search/filter/sort/pagination, `applications.test.ts`.
3. **Assignments & conflicts** — `FOR UPDATE` row-locked 5-active-assignment enforcement, COI declaration + auto-unassignment, due-date editing & removal pre-completion, `assignments.test.ts`.
4. **Reviews & status lifecycle** — `1–5` criterion scoring, draft save & completed lock, strict `Submitted → Assigned → Under Review → Decided` transitions with 3-review gate, `reviews-lifecycle.test.ts`.
5. **Bulk assignment & CSV export** — per-pair transactional bulk round assignment report and criterion CSV export, `rounds.test.ts`.
6. **Timeline, overdue alerts & dashboard** — immutable comments + PostgreSQL triggers, `alert_dismissals` keyed to `due_date_snapshot`, dashboard KPIs + 8-week buckets, `timeline-alerts-dashboard.test.ts`.
7. **Frontend UI, seed, acceptance tests & docs** — React 18 + Tailwind + Recharts SPA (`apps/web`), deterministic `scripts/seed.ts`, cross-module `tests/acceptance.test.ts`, `infra/*`, and documentation.

## Time tracking

| Session | Planned focus | Estimate | Actual | Outcome / cut |
|---|---|---:|---:|---|
| 1 | Foundation + auth | 1.5h | 1.0h | Done (`68f1a15`); verified with `auth.test.ts` |
| 2 | Applications + funding rounds | 1.5h | 1.0h | Done (`c60ff70`); verified with `applications.test.ts` |
| 3 | Assignments + conflicts | 2.0h | 1.0h | Done (`8f75da9`); verified concurrency + COI in `assignments.test.ts` |
| 4 | Reviews + status lifecycle | 2.0h | 1.0h | Done (`bb2fd22`); verified in `reviews-lifecycle.test.ts` |
| 5 | Search + bulk assignment + CSV | 1.5h | 1.0h | Done (`37e9c81`); verified in `rounds.test.ts` |
| 6 | Timeline + alerts + dashboard | 2.0h | 1.5h | Done (`6e0c760`); verified in `timeline-alerts-dashboard.test.ts` |
| 7 | Web UI + seed + acceptance + docs | 1.5h | 2.0h | Done; all stretch features intentionally cut |

## Scope rule
Stretch ideas were left out so all 10 mandatory goals could be implemented, tested on real PostgreSQL semantics, and documented cleanly.
