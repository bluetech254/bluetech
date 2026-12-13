-- Migration 040: Cash & expense power-ups
-- Idempotent — safe to re-run.

ALTER TABLE daily_expenses
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'other'
    CHECK (category IN ('transport','supplies','utilities','staff','maintenance','marketing','other'));
