# Architecture

## Status
Initial planning template. Replace proposed statements with the actual implemented architecture as it takes shape.

## Proposed direction
A modular monolith with a browser frontend, one API service, and a relational PostgreSQL database. Keep domain logic in application/service modules rather than spreading business rules across route handlers and UI components.

## Moving pieces
- Web client:
- API:
- Authentication/session mechanism:
- Database:
- Background/scheduled work, if any:
- Hosting:

## Request path: complete a review
Document the actual path from reviewer click through authentication, authorization, validation, transaction, persistence, audit event, and response.

## Module boundaries
- Identity and access:
- Funding rounds:
- Applications:
- Assignments and conflicts:
- Reviews:
- Workflow/status:
- Timeline/audit:
- Alerts:
- Dashboard/reporting:

## Decisions not to build
Record scope cuts and why. Do not list unimplemented stretch features as completed.

## Operational notes
- Local development:
- Production deployment:
- Environment variables:
- Migration process:
