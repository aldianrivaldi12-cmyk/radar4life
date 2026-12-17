-- Migration: 0001_business_feed.sql (Feed Panel Bisnis v1 — DO NOT run on production until Aldian approves)
-- Text-only business offers, manual moderation (Aldian + Claude, 1 working day SLA), no auto-publish, max 30 days auto-expire.

CREATE TABLE IF NOT EXISTS business_posters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  business_name TEXT NOT NULL,
  token_hash TEXT,
  token_expires_at INTEGER,
  session_hash TEXT,
  session_expires_at INTEGER,
  verified_at INTEGER,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL,
  last_post_at INTEGER
);

CREATE TABLE IF NOT EXISTS business_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poster_id INTEGER,
  email TEXT NOT NULL,
  business_name TEXT NOT NULL,
  category TEXT NOT NULL,
  family_tag INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  price_type TEXT NOT NULL,
  price_pence INTEGER NOT NULL DEFAULT 0,
  original_price_pence INTEGER,
  value_label TEXT NOT NULL DEFAULT '',
  conditions TEXT NOT NULL,
  spend_required INTEGER NOT NULL DEFAULT 0,
  effective_type TEXT NOT NULL,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  is_online INTEGER NOT NULL DEFAULT 0,
  postcode TEXT NOT NULL DEFAULT '-',
  lat REAL NOT NULL DEFAULT 0,
  lng REAL NOT NULL DEFAULT 0,
  url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  risk_score INTEGER NOT NULL DEFAULT 0,
  risk_flags TEXT NOT NULL DEFAULT '[]',
  reject_reason TEXT,
  human_verified_at INTEGER,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  item_id INTEGER,
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_bposts_status ON business_posts (status, created_at);
CREATE INDEX IF NOT EXISTS idx_bposts_end ON business_posts (status, end_at);
CREATE INDEX IF NOT EXISTS idx_bposts_item ON business_posts (item_id);

CREATE TABLE IF NOT EXISTS business_post_reports (
  post_id INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_breports_time ON business_post_reports (post_id, created_at);

CREATE TABLE IF NOT EXISTS business_blocklist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  value TEXT NOT NULL UNIQUE,
  reason TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
