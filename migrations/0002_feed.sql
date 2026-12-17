-- Radar4Life Feed v1 (Reddit-style Community Feed: business posts + curated cards, anonymous votes & moderated comments)
-- Applied via wrangler d1 migrations or manual production approval ONLY.

ALTER TABLE business_posts ADD COLUMN cover_image_url TEXT;

CREATE TABLE IF NOT EXISTS feed_votes (
  post_key TEXT NOT NULL,
  device_id TEXT NOT NULL,
  v INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_key, device_id)
);
CREATE INDEX IF NOT EXISTS idx_feed_votes_post ON feed_votes (post_key);

CREATE TABLE IF NOT EXISTS feed_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_key TEXT NOT NULL,
  body TEXT NOT NULL,
  nick TEXT NOT NULL DEFAULT '',
  device_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_feed_comments_post ON feed_comments (post_key, status, hidden, created_at);

CREATE TABLE IF NOT EXISTS feed_comment_reports (
  comment_id INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (comment_id, device_id)
);
CREATE INDEX IF NOT EXISTS idx_feed_comment_reports ON feed_comment_reports (comment_id, created_at);
