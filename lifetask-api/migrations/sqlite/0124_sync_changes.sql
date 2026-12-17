CREATE TABLE sync_changes (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL,
  version INTEGER NOT NULL,
  encrypted_delta TEXT NOT NULL,
  encryption_nonce TEXT NOT NULL,
  is_tombstone INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX sync_changes_owner_created ON sync_changes (owner_id, created_at);
