# Schema

## Status
Finalized from `apps/api/prisma/schema.prisma` and `apps/api/prisma/migrations/0001_init/migration.sql`.

## Table-by-table record

1. **`users`**
   - Columns: `id` (`SERIAL PK`), `name` (`TEXT NOT NULL`), `email` (`TEXT NOT NULL UNIQUE`), `password_hash` (`TEXT NOT NULL`), `role` (`TEXT NOT NULL CHECK (role IN ('program_officer', 'reviewer'))`), `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`).
2. **`funding_rounds`**
   - Columns: `id` (`SERIAL PK`), `name` (`TEXT NOT NULL UNIQUE`), `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`).
3. **`applications`**
   - Columns: `id` (`SERIAL PK`), `applicant_organization` (`TEXT NOT NULL`), `contact_email` (`TEXT NOT NULL`), `funding_round_id` (`INTEGER NOT NULL REFERENCES funding_rounds(id)`), `amount_requested` (`NUMERIC(12,2) NOT NULL CHECK (amount_requested > 0)`), `submission_date` (`DATE NOT NULL`), `owner_id` (`INTEGER NOT NULL REFERENCES users(id)`), `status` (`TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted','Assigned','Under Review','Decided'))`), `decision_outcome` (`TEXT CHECK (decision_outcome IN ('Approved','Declined','Waitlisted') OR decision_outcome IS NULL)`), `decision_notes` (`TEXT`), `decided_at` (`TIMESTAMPTZ`), `archived_at` (`TIMESTAMPTZ`), `created_at`, `updated_at`.
   - Indexes: `funding_round_id`, `status`, `owner_id`, `archived_at`, `submission_date`.
4. **`assignments`**
   - Columns: `id` (`SERIAL PK`), `application_id` (`INTEGER FK`), `reviewer_id` (`INTEGER FK`), `assigned_by` (`INTEGER FK`), `due_date` (`DATE NOT NULL`), `assigned_at` (`TIMESTAMPTZ`), `removed_at` (`TIMESTAMPTZ`), `removed_by` (`INTEGER FK`).
   - Indexes: Partial unique index `idx_active_assignment ON assignments(application_id, reviewer_id) WHERE removed_at IS NULL`, plus indexes on `reviewer_id` and `due_date`.
5. **`reviews`**
   - Columns: `id` (`SERIAL PK`), `application_id` (`INTEGER FK`), `reviewer_id` (`INTEGER FK`), `impact_score` (`INTEGER CHECK 1..5`), `feasibility_score` (`INTEGER CHECK 1..5`), `budget_score` (`INTEGER CHECK 1..5`), `comments` (`TEXT NOT NULL DEFAULT ''`), `status` (`TEXT CHECK ('draft','completed')`), `created_at`, `updated_at`, `completed_at`.
   - Unique: `(application_id, reviewer_id)`. Index: `(application_id, status)`.
6. **`conflicts_of_interest`**
   - Columns: `id` (`SERIAL PK`), `application_id` (`INTEGER FK`), `reviewer_id` (`INTEGER FK`), `reason` (`TEXT NOT NULL`), `declared_at` (`TIMESTAMPTZ`).
   - Unique: `(application_id, reviewer_id)`.
7. **`application_events`**
   - Columns: `id` (`SERIAL PK`), `application_id` (`INTEGER FK`), `actor_id` (`INTEGER FK`), `event_type` (`TEXT CHECK (...)`), `summary` (`TEXT NOT NULL`), `metadata` (`JSONB`), `created_at` (`TIMESTAMPTZ`).
   - Index: `(application_id, id)`.
   - Triggers: `trg_prevent_application_events_update` and `trg_prevent_application_events_delete` raise an exception on any `UPDATE` or `DELETE`.
8. **`alert_dismissals`**
   - Columns: `id` (`SERIAL PK`), `assignment_id` (`INTEGER FK`), `due_date_snapshot` (`DATE NOT NULL`), `dismissed_by` (`INTEGER FK`), `dismissed_at` (`TIMESTAMPTZ`).
   - Unique: `(assignment_id, due_date_snapshot)`.

## Integrity decisions

- **Exact decimal money:** Stored as PostgreSQL `NUMERIC(12,2)` and normalized via string splitting (`normalizeDecimalMoney`) in `@grant-review/shared` so JS floating-point precision loss never occurs.
- **Reviewer active assignment limit (5):** Enforced inside `prisma.$transaction` using `SELECT ... FROM users WHERE id = $1 FOR UPDATE` (`assignReviewerInTx`) before counting active uncompleted assignments on non-archived applications and inserting.
- **Database vs application enforcement:** Static bounds (1–5 scores, role/status enums, `amount_requested > 0`, uniqueness, foreign keys, append-only triggers) live in PostgreSQL; cross-table state transitions (`>= 3` completed reviews for `Decided`, COI blocking, active workload cap, locking completed reviews) are enforced transactionally in `apps/api/src/modules/*`.

## Relationships

- **One-to-many:** `funding_rounds -> applications`, `users (owner) -> applications`, `applications -> application_events`, `assignments -> alert_dismissals`.
- **Many-to-many:** `applications <-> users (reviewers)` via `assignments`, `reviews`, and `conflicts_of_interest`.

## Denormalization

- `application_events.summary` stores a human-readable snapshot alongside `metadata` (`JSONB`) so timeline rendering avoids joining historical lookup tables or re-formatting past states.

## 100x data bottlenecks

At 100x volume (~20,000+ applications):
1. `listApplications` runs `ILIKE '%term%'` scans on `applicant_organization` and `contact_email` plus three correlated count subqueries per row; adding `pg_trgm` GIN indexes and pre-aggregated lateral joins/materialized summary counts would be the first optimization.
2. Embedded `PGlite` (when used without external Postgres) runs single-process; production deployments should use managed PostgreSQL (`DATABASE_URL`) with connection pooling.
