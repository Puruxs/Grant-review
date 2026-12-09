# Acceptance Checklist — Source: Assignment 19

Track each item as `Not started`, `In progress`, `Verified`, or `Cut`.

## 1. Accounts and roles
- [x] Verified — Email/password sign-in. (`apps/api/tests/auth.test.ts`, `POST /api/auth/login`)
- [x] Verified — Program officer and reviewer roles. (`apps/api/src/middleware/auth.ts`, `apps/api/tests/auth.test.ts`)
- [x] Verified — Program officers can create, edit, archive applications, assign reviewers, and record decisions. (`applications.test.ts`, `assignments.test.ts`, `reviews-lifecycle.test.ts`)
- [x] Verified — Reviewers can only access applications assigned to them. (`applications.test.ts`, `tests/acceptance.test.ts`)
- [x] Verified — Reviewers can record reviews and declare conflicts. (`assignments.test.ts`, `reviews-lifecycle.test.ts`)
- [x] Verified — Server rejects reviewer attempts to create/edit/archive applications or assign reviewers. (`applications.test.ts`, `rounds.test.ts`)

## 2. Grant applications
- [x] Verified — Required fields: organization, contact email, funding round, exact decimal amount, submission date, owning officer. (`packages/shared/src/index.ts`, `applications.test.ts`)
- [x] Verified — Program officer can edit applications. (`PATCH /api/applications/:id`, `applications.test.ts`)
- [x] Verified — Archive hides from default views without deleting review history. (`POST /api/applications/:id/archive`, `tests/acceptance.test.ts`)
- [x] Verified — Restore is supported. (`POST /api/applications/:id/restore`, `applications.test.ts`)

## 3. Review scores
- [x] Verified — One review per reviewer/application assignment. (`UNIQUE (application_id, reviewer_id)`, `reviews-lifecycle.test.ts`)
- [x] Verified — Impact, Feasibility, Budget Justification each score 1–5. (`upsertReviewSchema`, SQL `CHECK`, `reviews-lifecycle.test.ts`)
- [x] Verified — Written comments. (`reviews.service.ts`, `reviews-lifecycle.test.ts`)
- [x] Verified — Draft can be saved and edited. (`submit: false`, `reviews-lifecycle.test.ts`)
- [x] Verified — Completed review cannot be changed. (`409 Conflict`, `reviews-lifecycle.test.ts`)
- [x] Verified — Conflict declaration stores a short reason. (`POST /api/applications/:id/conflict`, `assignments.test.ts`)
- [x] Verified — Application detail shows every completed review, reviewer name, scores, and comments. (`GET /api/applications/:id`, `ApplicationDetailPage.tsx`)

## 4. Status lifecycle
- [x] Verified — Supported lifecycle: Submitted → Assigned → Under Review → Decided. (`lifecycle.service.ts`, `reviews-lifecycle.test.ts`)
- [x] Verified — Assigning reviewers moves application to Assigned as specified. (`assignReviewerInTx`, `assignments.test.ts`)
- [x] Verified — Officer can move application to Under Review once reviewing is underway. (`POST /api/applications/:id/status`, `reviews-lifecycle.test.ts`)
- [x] Verified — Decided requires at least three completed reviews. (`MIN_REVIEWS_FOR_DECISION = 3`, `reviews-lifecycle.test.ts`)
- [x] Verified — Conflict reviewer cannot be assigned. (`409 Conflict`, `assignments.test.ts`, `rounds.test.ts`)
- [x] Verified — Any invalid transition is rejected server-side with an explanatory message. (`reviews-lifecycle.test.ts`)

## 5. Reviewer assignment
- [x] Verified — Officer can assign multiple reviewers to an application. (`assignments.test.ts`, `reviews-lifecycle.test.ts`)
- [x] Verified — Active assignment means review not yet completed. (`getActiveAssignmentCountInTx`, `reviews-lifecycle.test.ts`)
- [x] Verified — Maximum five active assignments per reviewer. (`assignments.test.ts` including concurrent `Promise.all` check)
- [x] Verified — Conflict and workload-limit violations rejected server-side. (`assignments.test.ts`, `rounds.test.ts`)
- [x] Verified — Officer can remove assignment only before review completion. (`DELETE /api/applications/:id/assignments/:assignmentId`, `reviews-lifecycle.test.ts`)
- [x] Verified — Due date can change only before review completion. (`PATCH /api/applications/:id/assignments/:assignmentId`, `reviews-lifecycle.test.ts`)
- [x] Verified — Reviewer has one list of all assigned applications. (`GET /api/applications`, `ApplicationsPage.tsx`)

## 6. Finding applications
- [x] Verified — Viewer sees only applications they are allowed to see. (`applications.service.ts`, `applications.test.ts`)
- [x] Verified — Search organization name and contact email. (`ILIKE` SQL query, `applications.service.ts`)
- [x] Verified — Filter by funding round, status, owning officer, and overdue reviews. (`applications.service.ts`, `ApplicationsPage.tsx`)
- [x] Verified — Sort by submission date, amount requested, or status. (`applications.test.ts`)
- [x] Verified — Server-side pagination includes total matching count. (`total`, `totalPages`, `applications.test.ts`)
- [x] Verified — Filtering/sorting/pagination happen on server, not by loading all rows into browser. (`listApplications` SQL `LIMIT`/`OFFSET`)

## 7. Bulk assignment and CSV
- [x] Verified — Officer selects a funding round and reviewer set. (`RoundsPage.tsx`, `POST /api/rounds/bulk-assign`)
- [x] Verified — Attempts assignment of each selected reviewer to each application in the round. (`rounds.service.ts`)
- [x] Verified — Returns per-pair success or refusal reason. (`rounds.test.ts`)
- [x] Verified — Refusal reasons include conflict of interest and five-active-assignment limit. (`rounds.test.ts`)
- [x] Verified — CSV exports every completed review in the round. (`GET /api/rounds/export`, `rounds.test.ts`)
- [x] Verified — CSV breaks out each criterion score. (`Impact Score,Feasibility Score,Budget Justification Score`, `rounds.test.ts`)

## 8. Dashboard
- [x] Verified — Open applications count. (`dashboard.service.ts`, `tests/acceptance.test.ts`)
- [x] Verified — Applications overdue for review count. (`timeline-alerts-dashboard.test.ts`, `tests/acceptance.test.ts`)
- [x] Verified — Applications ready for decision count. (`tests/acceptance.test.ts`)
- [x] Verified — Amount requested this month. (`timeline-alerts-dashboard.test.ts`, `tests/acceptance.test.ts`)
- [x] Verified — Breakdown by status. (`timeline-alerts-dashboard.test.ts`)
- [x] Verified — Breakdown by funding round. (`timeline-alerts-dashboard.test.ts`)
- [x] Verified — Applications decided per week over the last eight weeks. (`timeline-alerts-dashboard.test.ts`, `DashboardPage.tsx` Recharts)

## 9. Immutable history
- [x] Verified — Timeline records application creation. (`applications.test.ts`)
- [x] Verified — Timeline records status changes, old/new status, and actor. (`lifecycle.service.ts`, `assignments.service.ts`)
- [x] Verified — Timeline records reviewer assignments and removals. (`assignments.service.ts`)
- [x] Verified — Timeline records comments from program officers/reviewers. (`POST /api/applications/:id/comments`, `timeline-alerts-dashboard.test.ts`)
- [x] Verified — Timeline cannot be edited/deleted after creation, including by officers. (PostgreSQL triggers verified in `timeline-alerts-dashboard.test.ts`)

## 10. Overdue alerts
- [x] Verified — Overdue assignments appear in officer alert area. (`GET /api/alerts`, `AlertsPage.tsx`)
- [x] Verified — Navigation displays alert count. (`Layout.tsx` `alerts-badge`)
- [x] Verified — Officer can dismiss alert. (`POST /api/alerts/:assignmentId/dismiss`, `timeline-alerts-dashboard.test.ts`)
- [x] Verified — If due date changes and later passes again before completion, alert reappears. (`timeline-alerts-dashboard.test.ts`)

## Submission / operational
- [x] Verified locally — Incremental Git commits across 7 slices in local repo (`grant-review-antigravity`). (Push to public GitHub URL pending user action.)
- [ ] Not started (deployment config ready) — Free-tier hosted application URL (`infra/Dockerfile`, `infra/render.yaml` ready; live cloud URL pending user deployment).
- [x] Verified — Seeded demo data (`apps/api/src/db/seed.ts`, `scripts/seed.ts`, `tests/acceptance.test.ts`).
- [x] Verified — Demo credentials for every role in `SUBMISSION.md`.
- [x] Verified — Secrets are environment variables, not committed (`.env.example`, `.gitignore`).
- [x] Verified — Required docs completed honestly.
