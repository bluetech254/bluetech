-- =============================================================================
-- Migration 043: Staffing & shift notes (Phase 9)
--
--   - daily_reports.shift_notes  — free-text notes for the shift
--   - daily_reports.staff_on_duty — who was working
--   - daily_incidents table with severity + resolution tracking.
--     Unresolved incidents are surfaced across days (carry-forward).
--
-- Idempotent — safe to re-run.
-- =============================================================================

ALTER TABLE daily_reports
  ADD COLUMN IF NOT EXISTS shift_notes   TEXT,
  ADD COLUMN IF NOT EXISTS staff_on_duty TEXT;

CREATE TABLE IF NOT EXISTS daily_incidents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    daily_report_id UUID NOT NULL REFERENCES daily_reports(id) ON DELETE CASCADE,
    description     TEXT NOT NULL,
    severity        TEXT NOT NULL DEFAULT 'medium'
      CHECK (severity IN ('low', 'medium', 'high')),
    reported_by     UUID REFERENCES admins(id),
    resolved        BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at     TIMESTAMPTZ,
    resolved_by     UUID REFERENCES admins(id),
    resolution_note TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_incidents_report
  ON daily_incidents (daily_report_id);

CREATE INDEX IF NOT EXISTS idx_daily_incidents_unresolved
  ON daily_incidents (resolved, created_at DESC);
