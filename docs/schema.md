# Schema

## Status
Proposed entities only. Finalize this document from the actual migration/schema files after implementation.

## Candidate entities to evaluate

- User
- FundingRound
- Application
- Assignment
- Review
- ConflictOfInterest
- ApplicationEvent (append-only timeline)
- AlertDismissal (dismissal tied to the due-date value/version)

Do not blindly adopt this list. Verify each entity against the assignment, query patterns, and chosen ORM/database.

## Table-by-table record

For each actual table document:
- Column name and database type
- Primary key / foreign keys
- Nullability and defaults
- Unique/check constraints
- Indexes
- Relationship cardinality
- Whether enforced in DB or application code

## Integrity decisions to explain

- Exact decimal representation of money.
- Review score bounds (1–5).
- One review per assignment.
- Reviewer active assignment limit of five, including concurrency behavior.
- Conflict-of-interest exclusion.
- Three-completed-review decision gate.
- Completed review immutability.
- Append-only timeline.
- Alert dismissal invalidation after due-date change.

## Relationships
Describe one-to-many and many-to-many relationships from the final schema.

## Denormalization
Record any deliberate denormalization and why.

## 100x data
Identify likely bottlenecks using actual query patterns and indexes, not speculation alone.
