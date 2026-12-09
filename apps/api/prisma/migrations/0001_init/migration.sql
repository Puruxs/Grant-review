CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('program_officer', 'reviewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS funding_rounds (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
  id SERIAL PRIMARY KEY,
  applicant_organization TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  funding_round_id INTEGER NOT NULL REFERENCES funding_rounds(id),
  amount_requested NUMERIC(12, 2) NOT NULL CHECK (amount_requested > 0),
  submission_date DATE NOT NULL,
  owner_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Assigned', 'Under Review', 'Decided')),
  decision_outcome TEXT CHECK (decision_outcome IN ('Approved', 'Declined', 'Waitlisted') OR decision_outcome IS NULL),
  decision_notes TEXT,
  decided_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS applications_funding_round_id_idx ON applications(funding_round_id);
CREATE INDEX IF NOT EXISTS applications_status_idx ON applications(status);
CREATE INDEX IF NOT EXISTS applications_owner_id_idx ON applications(owner_id);
CREATE INDEX IF NOT EXISTS applications_archived_at_idx ON applications(archived_at);
CREATE INDEX IF NOT EXISTS applications_submission_date_idx ON applications(submission_date);

CREATE TABLE IF NOT EXISTS assignments (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  assigned_by INTEGER NOT NULL REFERENCES users(id),
  due_date DATE NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  removed_at TIMESTAMPTZ,
  removed_by INTEGER REFERENCES users(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_active_assignment
  ON assignments(application_id, reviewer_id)
  WHERE removed_at IS NULL;

CREATE INDEX IF NOT EXISTS assignments_reviewer_id_idx ON assignments(reviewer_id);
CREATE INDEX IF NOT EXISTS assignments_due_date_idx ON assignments(due_date);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  impact_score INTEGER NOT NULL CHECK (impact_score BETWEEN 1 AND 5),
  feasibility_score INTEGER NOT NULL CHECK (feasibility_score BETWEEN 1 AND 5),
  budget_score INTEGER NOT NULL CHECK (budget_score BETWEEN 1 AND 5),
  comments TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  UNIQUE (application_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS reviews_application_id_status_idx ON reviews(application_id, status);

CREATE TABLE IF NOT EXISTS conflicts_of_interest (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id),
  reviewer_id INTEGER NOT NULL REFERENCES users(id),
  reason TEXT NOT NULL,
  declared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (application_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS application_events (
  id SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id),
  actor_id INTEGER NOT NULL REFERENCES users(id),
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'created',
      'updated',
      'archived',
      'restored',
      'status_changed',
      'reviewer_assigned',
      'reviewer_removed',
      'due_date_changed',
      'review_completed',
      'conflict_declared',
      'comment'
    )
  ),
  summary TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS application_events_application_id_id_idx ON application_events(application_id, id);

CREATE OR REPLACE FUNCTION prevent_application_events_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'application_events is append-only and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_application_events_update ON application_events;
CREATE TRIGGER trg_prevent_application_events_update
  BEFORE UPDATE ON application_events
  FOR EACH ROW EXECUTE FUNCTION prevent_application_events_mutation();

DROP TRIGGER IF EXISTS trg_prevent_application_events_delete ON application_events;
CREATE TRIGGER trg_prevent_application_events_delete
  BEFORE DELETE ON application_events
  FOR EACH ROW EXECUTE FUNCTION prevent_application_events_mutation();

CREATE TABLE IF NOT EXISTS alert_dismissals (
  id SERIAL PRIMARY KEY,
  assignment_id INTEGER NOT NULL REFERENCES assignments(id),
  due_date_snapshot DATE NOT NULL,
  dismissed_by INTEGER NOT NULL REFERENCES users(id),
  dismissed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assignment_id, due_date_snapshot)
);
