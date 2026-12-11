-- =============================================================================
-- Migration 039: Daily Ops v2 Foundation
--
-- Phase 1 fixes:
--   - bookings.paid_at: proper payment timestamp (replaces updated_at filter)
--   - Indexes on all daily ops tables and orders/bookings for date queries
--
-- Phase 2 — admin model:
--   - branches table
--   - admins.branch_id, admins.totp_secret
--   - daily_audit_log table
--
-- Idempotent — safe to re-run.
-- =============================================================================

-- ── Phase 1: bookings paid_at ─────────────────────────────────────────────────

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ DEFAULT NULL;

-- Back-fill: for already-paid bookings, use updated_at as an approximation
UPDATE bookings
SET paid_at = updated_at
WHERE final_payment_status = 'paid'
  AND paid_at IS NULL;

-- Trigger: set paid_at the moment final_payment_status transitions to 'paid'
CREATE OR REPLACE FUNCTION set_booking_paid_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.final_payment_status = 'paid' AND
     (OLD.final_payment_status IS DISTINCT FROM 'paid') AND
     NEW.paid_at IS NULL THEN
    NEW.paid_at = NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_paid_at ON bookings;
CREATE TRIGGER trg_booking_paid_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_booking_paid_at();

-- ── Phase 1: indexes ──────────────────────────────────────────────────────────

-- Orders date index (EOD aggregation query)
CREATE INDEX IF NOT EXISTS idx_orders_created_at
  ON orders (created_at);

-- Bookings paid_at index
CREATE INDEX IF NOT EXISTS idx_bookings_paid_at
  ON bookings (paid_at);

-- Daily ops child-table indexes (all scoped by report_id)
CREATE INDEX IF NOT EXISTS idx_daily_leads_report
  ON daily_leads (daily_report_id);

CREATE INDEX IF NOT EXISTS idx_daily_expenses_report
  ON daily_expenses (daily_report_id);

CREATE INDEX IF NOT EXISTS idx_daily_logistics_report
  ON daily_logistics (daily_report_id);

-- Lead follow-up index (Phase 3 prep)
CREATE INDEX IF NOT EXISTS idx_daily_leads_follow_up
  ON daily_leads (follow_up_at)
  WHERE follow_up_at IS NOT NULL;

-- ── Phase 2: branches ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS branches (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  timezone    TEXT NOT NULL DEFAULT 'Africa/Nairobi',
  currency    TEXT NOT NULL DEFAULT 'KES',
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- RLS: service role only
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS "Service role full access on branches"
  ON branches FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Seed the single branch (idempotent)
INSERT INTO branches (name, timezone, currency)
SELECT 'Fixit Blue Technology — Nairobi CBD', 'Africa/Nairobi', 'KES'
WHERE NOT EXISTS (SELECT 1 FROM branches LIMIT 1);

-- ── Phase 2: extend admins table ─────────────────────────────────────────────

ALTER TABLE admins
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id),
  ADD COLUMN IF NOT EXISTS totp_secret TEXT DEFAULT NULL;

-- Back-fill existing admins onto the single branch
UPDATE admins
SET branch_id = (SELECT id FROM branches LIMIT 1)
WHERE branch_id IS NULL;

-- ── Phase 2: daily_audit_log ─────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS daily_audit_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id   UUID REFERENCES daily_reports(id) ON DELETE SET NULL,
  admin_id    UUID REFERENCES admins(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  payload     JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_audit_log_report
  ON daily_audit_log (report_id);

CREATE INDEX IF NOT EXISTS idx_daily_audit_log_admin
  ON daily_audit_log (admin_id);

CREATE INDEX IF NOT EXISTS idx_daily_audit_log_created
  ON daily_audit_log (created_at DESC);

-- RLS: service role only
ALTER TABLE daily_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS "Service role full access on daily_audit_log"
  ON daily_audit_log FOR ALL TO service_role USING (true) WITH CHECK (true);
