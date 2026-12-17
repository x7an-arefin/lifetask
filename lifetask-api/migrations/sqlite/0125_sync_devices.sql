CREATE TABLE sync_devices (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  device_key TEXT NOT NULL,
  device_name TEXT NOT NULL,
  platform TEXT NOT NULL,
  app_version TEXT,
  last_sync_version INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  is_revoked INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX sync_devices_owner_created ON sync_devices (owner_id, created_at);

CREATE UNIQUE INDEX sync_devices_device_key_unique ON sync_devices (device_key);
