CREATE TABLE time_blocks (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  item_type VARCHAR(32) NOT NULL,
  item_id VARCHAR(36),
  title VARCHAR(500),
  block_date VARCHAR(32) NOT NULL,
  start_minute BIGINT NOT NULL,
  duration_minutes BIGINT NOT NULL,
  color VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX time_blocks_owner_created ON time_blocks (owner_id, created_at);
