# Plan

See [implementation-plan.md](./implementation-plan.md) for the full session breakdown, build order, estimates vs actuals, and scope cuts.

- **Session order:** Foundation & Auth → Applications & Rounds → Assignments & Conflicts (with row locking) → Reviews & Status Lifecycle → Bulk Assign & CSV Export → Immutable Timeline, Overdue Alerts & Dashboard → React Web UI, Deterministic Seed, Cross-Module Acceptance Tests, and Docs.
- **Why this order:** Server-side invariants (RBAC, exact decimals, concurrency-safe 5-assignment limit, 3-review decision gate, and immutable triggers) carry the highest risk and were proven via integration tests before building the UI.
- **What was cut:** All optional stretch ideas (applicant portal, configurable rubrics, email notifications, calibration reports) and external cloud provisioning (left ready in `infra/Dockerfile` and `infra/render.yaml`).
