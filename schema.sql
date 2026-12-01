CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('free','deals','clearance','events')),
  category TEXT NOT NULL CHECK (category IN ('food','supermarket','tickets','shopping','family','fuel','services')),
  title TEXT NOT NULL,
  place_name TEXT NOT NULL,
  postcode TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  start_at INTEGER NOT NULL,
  end_at INTEGER NOT NULL,
  value_label TEXT NOT NULL DEFAULT '',
  saving_pence INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual',
  source_url TEXT,
  checked_at INTEGER NOT NULL,
  sponsored INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_end ON items (end_at);
CREATE TABLE IF NOT EXISTS reports (
  item_id INTEGER NOT NULL,
  device_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (item_id, device_id)
);
CREATE TABLE IF NOT EXISTS postcode_cache (
  postcode TEXT PRIMARY KEY,
  lat REAL NOT NULL,
  lng REAL NOT NULL
);
