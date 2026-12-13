-- Migration 042: Logistics Intelligence — named drivers (Phase 5)
-- Idempotent — safe to re-run.

ALTER TABLE daily_logistics
  ADD COLUMN IF NOT EXISTS driver_name TEXT;

-- Speeds up "what did this driver do" style lookups later; cheap to add now.
CREATE INDEX IF NOT EXISTS idx_daily_logistics_driver
  ON daily_logistics (driver_name)
  WHERE driver_name IS NOT NULL;
