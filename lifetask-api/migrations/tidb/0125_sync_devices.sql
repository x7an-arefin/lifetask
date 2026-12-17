CREATE TABLE sync_devices (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  device_key VARCHAR(96) NOT NULL,
  device_name VARCHAR(120) NOT NULL,
  platform VARCHAR(32) NOT NULL,
  app_version VARCHAR(32),
  last_sync_version BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL,
  is_revoked TINYINT(1) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX sync_devices_owner_created ON sync_devices (owner_id, created_at);

CREATE UNIQUE INDEX sync_devices_device_key_unique ON sync_devices (device_key);
