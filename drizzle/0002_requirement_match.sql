-- Must-have matching (2026-12). Additive, safe to run more than once.
ALTER TABLE search_configs ADD COLUMN IF NOT EXISTS requirement_level ENUM('strict','balanced','open') NOT NULL DEFAULT 'balanced' AFTER ai_instructions;
ALTER TABLE job_listings ADD COLUMN IF NOT EXISTS requirements LONGTEXT NULL AFTER match_reasoning;
