# Proposed Implementation Plan

This is a starting plan, not a claim about work already completed. Update estimates with actual time as work happens. The assignment suggests roughly 12 hours across a week.

## Delivery order

1. **Project foundation** — confirm stack, initialize frontend/backend, database connection, lint/typecheck/test commands, environment handling.
2. **Identity and authorization** — seed roles, sign-in, server-side role/ownership checks.
3. **Application and funding-round vertical slice** — schema, create/list/detail/edit/archive/restore.
4. **Assignment and conflict vertical slice** — assignment lifecycle, conflict declaration, five-active-assignment enforcement, due dates.
5. **Review and decision vertical slice** — draft/completed review, score validation, immutable completion, status transitions, three-review decision gate.
6. **Query and reporting** — server-side search/filter/sort/pagination, bulk assignment result report, CSV export.
7. **History, alerts, dashboard** — append-only timeline, date-sensitive alert dismissal, dashboard metrics/charts.
8. **Hardening and delivery** — negative-path tests, seeded demo dataset, deploy, docs, submission checklist.

## Time tracking

| Session | Planned focus | Estimate | Actual | Outcome / cut |
|---|---|---:|---:|---|
| 1 | Foundation + auth |  |  | |
| 2 | Applications + funding rounds |  |  | |
| 3 | Assignments + conflicts |  |  | |
| 4 | Reviews + status lifecycle |  |  | |
| 5 | Search + bulk assignment + CSV |  |  | |
| 6 | Timeline + alerts + dashboard |  |  | |
| 7 | Tests + deploy + documentation |  |  | |

## Scope rule

Do not start stretch ideas until all ten required goals are implemented and verified. If time is short, reduce visual polish before compromising business rules, authorization, history, or acceptance tests.
