CREATE TABLE notebooks (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  icon VARCHAR(64),
  color VARCHAR(32),
  sort_by VARCHAR(32) NOT NULL,
  sort_order_dir VARCHAR(32) NOT NULL,
  is_pin_locked TINYINT(1) NOT NULL,
  pin_hash VARCHAR(128),
  sort_order BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX notebooks_owner_created ON notebooks (owner_id, created_at);
