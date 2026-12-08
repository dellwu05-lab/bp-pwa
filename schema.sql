-- Cloudflare D1 Schema for 血壓隨手記 (bp-pwa)
-- 程式亦會在首次存取時自動建立這些資料表

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  avatar_url TEXT,
  password_hash TEXT,
  google_sub TEXT UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bp_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  sys INTEGER NOT NULL,
  dia INTEGER NOT NULL,
  pulse INTEGER NOT NULL,
  timestamp TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  note TEXT,
  source TEXT DEFAULT 'manual',
  profile_id TEXT NOT NULL DEFAULT 'default',
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bp_records_user_ts
  ON bp_records(user_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY,
  settings_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user
  ON sessions(user_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);
