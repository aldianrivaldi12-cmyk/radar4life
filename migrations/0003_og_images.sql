-- Radar4Life og:image cache & gradual backfill for Feed and Radar cards
-- Committed only; applied via ensureSchema/migration after approval.

ALTER TABLE items ADD COLUMN og_image_url TEXT;
ALTER TABLE items ADD COLUMN og_checked_at INTEGER;

CREATE TABLE IF NOT EXISTS og_cache (
  url TEXT PRIMARY KEY,
  image_url TEXT,
  checked_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_items_og_check ON items (og_checked_at, end_at);
