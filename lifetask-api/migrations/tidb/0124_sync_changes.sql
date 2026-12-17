CREATE TABLE sync_changes (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  device_id VARCHAR(64) NOT NULL,
  entity_type VARCHAR(48) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  operation VARCHAR(32) NOT NULL,
  version BIGINT NOT NULL,
  encrypted_delta MEDIUMTEXT NOT NULL,
  encryption_nonce VARCHAR(64) NOT NULL,
  is_tombstone TINYINT(1) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX sync_changes_owner_created ON sync_changes (owner_id, created_at);
