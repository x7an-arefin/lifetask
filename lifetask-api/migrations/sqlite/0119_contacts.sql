CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT,
  nickname TEXT,
  avatar_file_id TEXT,
  avatar_color TEXT NOT NULL,
  category TEXT NOT NULL,
  intention TEXT NOT NULL,
  reconnect_cadence TEXT,
  reconnect_interval_days INTEGER,
  last_connected_at INTEGER,
  next_reconnect_at INTEGER,
  birthday TEXT,
  custom_fields_json TEXT,
  is_archived INTEGER NOT NULL,
  source TEXT,
  source_id TEXT,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX contacts_owner_created ON contacts (owner_id, created_at);
