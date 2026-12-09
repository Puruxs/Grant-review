# Grant Application Review System

A take-home project scaffold for Assignment 19 — Grant Application Review.

This repository is intentionally a **guided scaffold, not a pre-built solution**. The original assignment brief is preserved in `docs/assignment-brief.md`. The implementation agent should build the application against that brief and keep the required evidence of engineering judgement up to date.

## Agent roles

- **Antigravity — primary building agent:** implement code, run commands, create tests, fix failures, and make incremental Git commits.
- **ChatGPT — project assistant / reviewer:** help clarify requirements, review architecture and code, identify edge cases, challenge design decisions, and help prepare for the technical discussion. ChatGPT should not silently override the assignment or claim unverified implementation is complete.
- **You — project owner:** approve material design choices, run/inspect the app, understand the code, and verify every requirement before submission.

## Start here

1. Open this folder as the project/workspace in Antigravity.
2. Read `GEMINI.md` first, then `docs/assignment-brief.md`, `docs/acceptance-checklist.md`, and `docs/implementation-plan.md`.
3. Ask Antigravity to inspect the scaffold and propose the first small implementation slice before making broad changes.
4. Confirm the stack choice in `docs/stack-decision.md`.
5. Implement one vertical slice at a time. Run tests and commit after each meaningful step.
6. Update the required documents as decisions and implementation evolve. Do not fabricate past work, estimates, AI prompts, test results, or deployment details.

## Suggested stack (confirm before implementation)

A pragmatic default is:
- Frontend: React + TypeScript + Vite + Tailwind
- Backend: Node.js + TypeScript + Express
- Database: PostgreSQL
- ORM/migrations: Prisma
- Validation: Zod
- Tests: Vitest/Jest + Supertest, plus focused browser smoke tests
- Hosting: any suitable free-tier provider

The assignment permits any stack. Prefer the stack the project owner can explain and work with fastest. See `docs/stack-decision.md`.

## Repository layout

```text
.
├── apps/
│   ├── api/             # Backend application
│   └── web/             # Frontend application
├── packages/
│   └── shared/          # Shared types/schemas only when useful
├── docs/                # Assignment, architecture, decisions, plan, AI log
├── infra/               # Deployment/configuration notes
├── scripts/             # Seed, maintenance, and helper scripts
├── tests/               # Cross-module / acceptance tests
├── GEMINI.md            # Antigravity agent operating instructions
├── AGENTS.md            # General coding-agent instructions
└── SUBMISSION.md        # Final submission record
```

## Non-negotiable project habits

- Treat the ten required goals in the assignment brief as the acceptance criteria. Stretch goals are out of scope until all ten are solid.
- Enforce permissions and workflow rules on the server, not only in the UI.
- Keep exact money values in a decimal-safe database type.
- Use database transactions / concurrency-safe enforcement for rules such as reviewer workload limits and decision eligibility.
- Keep audit history append-only.
- Search, filtering, sorting, and pagination must be server-side.
- Commit incrementally with meaningful messages. Do not squash the entire project into one initial commit.
- Never commit `.env`, secrets, credentials, or production connection strings.
- Record actual AI prompts used in `docs/ai-prompts.md`, including incorrect output and corrections.
- Keep documentation honest and written in the project owner's own understanding.

## Current status

Scaffold only. No application features are implemented yet.
