-- Additive changes from the 2026-12 review. Safe to run more than once.
ALTER TABLE users ADD COLUMN IF NOT EXISTS writing_sample TEXT NULL AFTER professional_summary;
ALTER TABLE generated_documents ADD COLUMN IF NOT EXISTS match_report LONGTEXT NULL AFTER content_text;
CREATE TABLE IF NOT EXISTS source_cache (
  cache_key CHAR(64) NOT NULL PRIMARY KEY,
  payload MEDIUMTEXT NOT NULL,
  expires_at TIMESTAMP NOT NULL DEFAULT '2000-01-01 00:00:00',
  KEY idx_source_cache_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO credit_rates (rate_key, credits, label, description, sort_order)
VALUES ('improve_document', 2, 'Improve with AI', 'Apply an instruction to an existing resume or cover letter', 7);
