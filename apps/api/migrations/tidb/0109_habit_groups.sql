CREATE TABLE habit_groups (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  name VARCHAR(255) NOT NULL,
  color VARCHAR(32),
  is_collapsed TINYINT(1) NOT NULL,
  sort_order BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX habit_groups_owner_created ON habit_groups (owner_id, created_at);
