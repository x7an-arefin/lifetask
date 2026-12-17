CREATE TABLE calendar_connections (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  display_name TEXT NOT NULL,
  encrypted_credentials TEXT,
  calendar_url TEXT,
  color TEXT NOT NULL,
  sync_mode TEXT NOT NULL,
  read_only INTEGER NOT NULL,
  is_enabled INTEGER NOT NULL,
  last_synced_at INTEGER,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX calendar_connections_owner_created ON calendar_connections (owner_id, created_at);
