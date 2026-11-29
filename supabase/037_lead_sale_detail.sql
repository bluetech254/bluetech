-- Add sale_detail to daily_leads for closed-lead capture
ALTER TABLE daily_leads ADD COLUMN IF NOT EXISTS sale_detail TEXT;
