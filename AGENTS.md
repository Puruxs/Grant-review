# Shared Agent Instructions

- Read `GEMINI.md` and `docs/assignment-brief.md` before implementation.
- Keep changes scoped, explain assumptions, and avoid unnecessary dependencies.
- Prefer TypeScript strict mode where TypeScript is selected.
- Use clear domain names: application, funding round, assignment, review, conflict of interest, program officer.
- Do not use floating-point arithmetic for requested grant amounts.
- Never trust client-supplied role, reviewer identity, assignment count, review completion state, or decision eligibility.
- Use parameterized ORM/database operations.
- Add tests for both successful and rejected operations.
- Keep user-facing errors understandable and non-leaky.
- Do not store secrets in Git.
- Do not claim a feature is complete until it has been tested.
