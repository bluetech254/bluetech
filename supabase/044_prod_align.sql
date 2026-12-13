-- =============================================================================
-- Migration 044: Prod schema alignment for Daily Ops v2
--
-- The production Postgres predates parts of Phases 1-9. This migration is a
-- single idempotent pass that brings prod up to the schema the deployed code
-- expects. It is Postgres-generic (no Supabase RLS / auth.uid() policies —
-- all access flows through the authenticated API service).
--
-- Covers:
--   * daily_leads: sale_detail, follow_up_at, assigned_to + follow-up index
--   * daily_leads: status/source check constraints aligned to app values
--     (app writes 'lost'; legacy DB allowed 'no_go'; sources extended)
--   * daily_expenses.category with validation check
--   * daily_logistics: customer_name / customer_phone / driver_name
--   * bookings.paid_at (+ back-fill + trigger) for indexed EOD aggregation
--   * branches, admins.branch_id / admins.totp_secret (Phase 2)
--   * daily_audit_log (Phase 2)
--   * daily_reports.shift_notes / staff_on_duty + daily_incidents (Phase 9)
--   * reviews table (client reviews feature; router already mounted)
--
-- Idempotent — safe to re-run.
-- =============================================================================

-- ── daily_leads columns ─────────────────────────────────────────────────────

ALTER TABLE daily_leads
  ADD COLUMN IF NOT EXISTS sale_detail TEXT,
  ADD COLUMN IF NOT EXISTS follow_up_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES admins(id);

CREATE INDEX IF NOT EXISTS idx_daily_leads_follow_up
  ON daily_leads (follow_up_at)
  WHERE follow_up_at IS NOT NULL;

-- ── daily_leads check constraints (align to app-side values) ────────────────

ALTER TABLE daily_leads DROP CONSTRAINT IF EXISTS daily_leads_status_check;
ALTER TABLE daily_leads DROP CONSTRAINT IF EXISTS daily_leads_source_check;

UPDATE daily_leads SET status = 'lost'  WHERE status = 'no_go';
UPDATE daily_leads SET source = 'other' WHERE source IS NOT NULL AND source NOT IN
  ('google','google_maps','website','instagram','facebook','tiktok','youtube',
   'threads','referral','other','unknown');

ALTER TABLE daily_leads ADD CONSTRAINT daily_leads_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'closed'::text, 'lost'::text, 'scheduled'::text]));

ALTER TABLE daily_leads ADD CONSTRAINT daily_leads_source_check
  CHECK (source IS NULL OR source = ANY (ARRAY['google'::text, 'google_maps'::text,
    'website'::text, 'instagram'::text, 'facebook'::text, 'tiktok'::text,
    'youtube'::text, 'threads'::text, 'referral'::text, 'other'::text, 'unknown'::text]));

-- ── daily_expenses.category ──────────────────────────────────────────────────

ALTER TABLE daily_expenses
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'other';

ALTER TABLE daily_expenses DROP CONSTRAINT IF EXISTS daily_expenses_category_check;
ALTER TABLE daily_expenses ADD CONSTRAINT daily_expenses_category_check
  CHECK (category = ANY (ARRAY['transport'::text, 'supplies'::text, 'utilities'::text,
    'staff'::text, 'maintenance'::text, 'marketing'::text, 'other'::text]));

-- ── daily_logistics columns ──────────────────────────────────────────────────

ALTER TABLE daily_logistics
  ADD COLUMN IF NOT EXISTS customer_name  TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS driver_name    TEXT;

CREATE INDEX IF NOT EXISTS idx_daily_logistics_driver
  ON daily_logistics (driver_name)
  WHERE driver_name IS NOT NULL;

-- ── bookings.paid_at (indexed EOD aggregation) ──────────────────────────────

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ DEFAULT NULL;

UPDATE bookings
SET paid_at = updated_at
WHERE final_payment_status = 'paid'
  AND paid_at IS NULL;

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

CREATE INDEX IF NOT EXISTS idx_bookings_paid_at ON bookings (paid_at);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at);

-- ── branches + admins extension (Phase 2) ──────────────────────────────────

CREATE TABLE IF NOT EXISTS branches (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        TEXT NOT NULL,
    timezone    TEXT NOT NULL DEFAULT 'Africa/Nairobi',
    currency    TEXT NOT NULL DEFAULT 'KES',
    created_at  TIMESTAMPTZ DEFAULT now()
);

INSERT INTO branches (name, timezone, currency)
SELECT 'Fixit Blue Technology — Nairobi CBD', 'Africa/Nairobi', 'KES'
WHERE NOT EXISTS (SELECT 1 FROM branches LIMIT 1);

ALTER TABLE admins
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id),
  ADD COLUMN IF NOT EXISTS totp_secret TEXT DEFAULT NULL;

UPDATE admins
SET branch_id = (SELECT id FROM branches LIMIT 1)
WHERE branch_id IS NULL;

-- ── daily_audit_log (Phase 2) ──────────────────────────────────────────────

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

-- ── staffing & incidents (Phase 9) ─────────────────────────────────────────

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

-- ── reviews (client feature; router mounted in the API) ────────────────────

CREATE TABLE IF NOT EXISTS reviews (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type   TEXT NOT NULL CHECK (target_type IN ('product', 'service')),
  target_id     TEXT NOT NULL,
  rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment       TEXT NOT NULL CHECK (char_length(comment) BETWEEN 5 AND 1000),
  reviewer_name TEXT NOT NULL DEFAULT 'Anonymous',
  is_visible    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS reviews_target_idx
  ON reviews (target_type, target_id, is_visible, created_at DESC);
CREATE INDEX IF NOT EXISTS reviews_user_idx
  ON reviews (user_id);
