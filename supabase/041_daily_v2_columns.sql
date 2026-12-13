-- =============================================================================
-- Migration 041: Daily Ops v2 new columns
--
-- Phase 3 — Lead Intelligence:
--   - daily_leads.follow_up_at: scheduled follow-up timestamp
--   - daily_leads.assigned_to: owning admin
--
-- Phase 5 — Logistics Intelligence:
--   - daily_logistics.customer_name / customer_phone: customer linkage
--
-- (daily_expenses.category is covered by 040_cash_expenses.sql)
--
-- Idempotent — safe to re-run.
-- =============================================================================

ALTER TABLE daily_leads
  ADD COLUMN IF NOT EXISTS follow_up_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS assigned_to  UUID REFERENCES admins(id);

ALTER TABLE daily_logistics
  ADD COLUMN IF NOT EXISTS customer_name  TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT;

-- Index expected by 039 (safe to re-assert now that the column exists)
CREATE INDEX IF NOT EXISTS idx_daily_leads_follow_up
  ON daily_leads (follow_up_at)
  WHERE follow_up_at IS NOT NULL;
