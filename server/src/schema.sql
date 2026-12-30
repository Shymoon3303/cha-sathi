CREATE TABLE IF NOT EXISTS app_meta (schema_version INT NOT NULL);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,                  -- for a tea worker this is their code, never their name
  login_id TEXT NOT NULL UNIQUE,       -- an email, or a worker's card number (w-1a2b3c4d)
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('worker','ngo','admin')),
  worker_id UUID UNIQUE,               -- set only for tea workers: the person this login belongs to
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tea_gardens (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL,
  district TEXT NOT NULL,
  district_en TEXT NOT NULL,
  location TEXT
);

CREATE TABLE IF NOT EXISTS workers (
  id UUID PRIMARY KEY,
  worker_code TEXT NOT NULL UNIQUE,
  name TEXT,
  phone TEXT,
  garden_id UUID NOT NULL REFERENCES tea_gardens(id),
  consent_status TEXT NOT NULL CHECK (consent_status IN ('given','withdrawn')),
  consent_at TIMESTAMPTZ NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rates are only ever added. To correct one, add another with the same start date.
-- Each wage record keeps the rate it was worked out with, so old sums never change.
CREATE TABLE IF NOT EXISTS wage_rates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  garden_id UUID REFERENCES tea_gardens(id),   -- NULL: all gardens
  daily_wage NUMERIC(8,2) NOT NULL CHECK (daily_wage > 0),
  target_kg NUMERIC(6,2) NOT NULL CHECK (target_kg > 0),
  extra_rate NUMERIC(8,2) NOT NULL CHECK (extra_rate >= 0),
  effective_from DATE NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wage_records (
  id UUID PRIMARY KEY,
  worker_id UUID NOT NULL REFERENCES workers(id),
  work_date DATE NOT NULL,
  task TEXT,
  work_type TEXT NOT NULL CHECK (work_type IN ('plucking','other')),
  kg NUMERIC(6,2),
  rate_id BIGINT REFERENCES wage_rates(id),
  expected_amount NUMERIC(10,2) NOT NULL CHECK (expected_amount >= 0),
  received_amount NUMERIC(10,2) NOT NULL CHECK (received_amount >= 0),
  difference NUMERIC(10,2) GENERATED ALWAYS AS (expected_amount - received_amount) STORED,
  payment_date DATE,
  note TEXT,
  created_by UUID NOT NULL REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (work_type <> 'plucking' OR kg > 0)
);

CREATE TABLE IF NOT EXISTS complaints (
  id UUID PRIMARY KEY,
  case_code TEXT NOT NULL UNIQUE,
  worker_id UUID REFERENCES workers(id),
  garden_id UUID NOT NULL REFERENCES tea_gardens(id),
  wage_record_id UUID REFERENCES wage_records(id),
  anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN
    ('submitted','under_review','more_info','verified','referred','action_taken','resolved','unresolved')),
  assigned_to UUID REFERENCES users(id),
  created_by UUID NOT NULL REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  first_reviewed_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  worker_answer TEXT CHECK (worker_answer IN ('yes','no')),   -- is it really solved?
  answered_by UUID REFERENCES users(id),
  -- An anonymous complaint can never point back to a worker, directly or through a wage record.
  CHECK (NOT anonymous OR (worker_id IS NULL AND wage_record_id IS NULL))
);

CREATE TABLE IF NOT EXISTS welfare_reports (
  id UUID PRIMARY KEY,
  case_code TEXT NOT NULL UNIQUE,
  worker_id UUID REFERENCES workers(id),
  garden_id UUID NOT NULL REFERENCES tea_gardens(id),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('normal','high','urgent')),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN
    ('submitted','under_review','more_info','verified','referred','action_taken','resolved','unresolved')),
  assigned_to UUID REFERENCES users(id),
  created_by UUID NOT NULL REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  first_reviewed_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  worker_answer TEXT CHECK (worker_answer IN ('yes','no')),   -- is it really solved?
  answered_by UUID REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS attachments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  complaint_id UUID REFERENCES complaints(id),
  welfare_report_id UUID REFERENCES welfare_reports(id),
  evidence_type TEXT NOT NULL CHECK (evidence_type IN ('voice')),
  mime TEXT NOT NULL,
  data BYTEA NOT NULL,
  CHECK (num_nonnulls(complaint_id, welfare_report_id) = 1)
);

CREATE TABLE IF NOT EXISTS facilities (
  id UUID PRIMARY KEY,
  garden_id UUID NOT NULL REFERENCES tea_gardens(id),
  type TEXT NOT NULL CHECK (type IN ('health','water','sanitation','other')),
  name TEXT NOT NULL,
  name_en TEXT NOT NULL,
  detail TEXT NOT NULL,
  detail_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS case_updates (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  complaint_id UUID REFERENCES complaints(id),
  welfare_report_id UUID REFERENCES welfare_reports(id),
  updated_by UUID NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  status TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(complaint_id, welfare_report_id) = 1)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  action TEXT NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sync_records (
  client_record_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  case_code TEXT,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workers_creator ON workers(created_by);
CREATE INDEX IF NOT EXISTS idx_wages_worker ON wage_records(worker_id);
-- The target is for a whole day, so a day has one plucking record. This also stops the worker and
-- the NGO worker from both entering the same day.
CREATE UNIQUE INDEX IF NOT EXISTS one_plucking_a_day ON wage_records(worker_id, work_date) WHERE work_type = 'plucking';
CREATE INDEX IF NOT EXISTS idx_complaints_assigned ON complaints(assigned_to);
CREATE INDEX IF NOT EXISTS idx_welfare_assigned ON welfare_reports(assigned_to);
CREATE INDEX IF NOT EXISTS idx_updates_complaint ON case_updates(complaint_id);
CREATE INDEX IF NOT EXISTS idx_updates_welfare ON case_updates(welfare_report_id);

-- The audit log is append-only, even for the application itself.
CREATE OR REPLACE FUNCTION forbid_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END $$;
DROP TRIGGER IF EXISTS audit_append_only ON audit_logs;
CREATE TRIGGER audit_append_only BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_audit_change();
