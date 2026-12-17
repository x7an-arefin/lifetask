CREATE TABLE calendar_connections (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  provider VARCHAR(32) NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  encrypted_credentials TEXT,
  calendar_url VARCHAR(1000),
  color VARCHAR(32) NOT NULL,
  sync_mode VARCHAR(32) NOT NULL,
  read_only BOOLEAN NOT NULL,
  is_enabled BOOLEAN NOT NULL,
  last_synced_at BIGINT,
  is_encrypted BOOLEAN NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX calendar_connections_owner_created ON calendar_connections (owner_id, created_at);
