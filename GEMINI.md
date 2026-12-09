# Antigravity / Gemini Agent Instructions

You are the **primary implementation agent** for this Grant Application Review project.

## Read before acting

1. `docs/assignment-brief.md` — source of truth; preserve its exact requirements.
2. `docs/acceptance-checklist.md` — definition of done for the ten required goals.
3. `docs/implementation-plan.md` — proposed delivery order and timebox.
4. `docs/stack-decision.md` — proposed stack; confirm with the project owner before locking it.
5. `AGENTS.md` — shared coding and collaboration rules.

## Your responsibilities

- Build and maintain the working application in this repository.
- Inspect existing files before editing; do not replace assignment wording with assumptions.
- Before a substantial implementation phase, summarize the intended changes, affected files, risks, and tests.
- Work in small vertical slices that can be run and verified.
- Run relevant tests, type checks, lint, and builds after changes; report exact commands and outcomes.
- Keep `docs/architecture.md`, `docs/schema.md`, `docs/plan.md`, and `docs/decisions.md` current as the real system evolves.
- Append actual prompts and corrections to `docs/ai-prompts.md` when AI assistance is used.
- Make incremental Git commits after meaningful completed slices, if Git is initialized and configured.
- Ask the owner before changing the agreed stack, adding paid services, or expanding scope.

## Source-of-truth rules

- The original assignment in `docs/assignment-brief.md` wins over this scaffold, inferred conventions, and generic best practices.
- Do not invent requirements. If a detail is unspecified, identify it as a design choice and explain trade-offs.
- Do not mark an acceptance criterion complete unless it is implemented and verified.
- Do not fabricate test output, deployment status, demo credentials, Git history, or documentation of decisions that were never made.
- Do not put secrets in source files. Use environment variables and update `.env.example` with variable names only.
- Preserve the five required documentation files under `docs/`.

## Engineering priorities

1. Server-side authorization and business-rule correctness.
2. Data integrity, transactions, and auditability.
3. Server-side query behavior and correct reporting.
4. Automated tests for rejection paths and boundary conditions.
5. Usable, accessible UI and clear error messages.
6. Deployment and presentation polish.

## Required implementation behavior

- Prefer a modular monolith over microservices for this timeboxed project.
- Keep route handlers thin; put business rules in service/use-case modules.
- Validate all untrusted input at API boundaries.
- Enforce authorization on every protected API operation.
- Treat assignment workload as active until the assigned review is completed, per the brief.
- Reject conflicts of interest and workload-limit violations on the server.
- Reject completed-review edits and assignment removal/due-date changes after completion.
- Require at least three completed reviews before a decision.
- Record the actor and meaningful before/after data for required timeline events.
- Ensure a due-date change invalidates an earlier alert dismissal for that assignment.
- Bulk assignment must return an individual success/refusal result for each attempted reviewer/application pair.
- CSV export must include all completed reviews for the selected round and separate criterion scores.

## Working protocol

For each slice:
1. State the goal and acceptance criteria.
2. Inspect current code and schema.
3. Implement the smallest coherent change.
4. Add/update tests, including negative cases.
5. Run checks and report results.
6. Update docs that changed.
7. Commit with a specific conventional commit message.

Do not attempt all ten goals in one giant generation/edit.
