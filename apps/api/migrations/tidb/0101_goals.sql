CREATE TABLE goals (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  area_id VARCHAR(36) NOT NULL,
  title VARCHAR(500) NOT NULL,
  description MEDIUMTEXT,
  icon VARCHAR(64),
  color VARCHAR(32),
  due_date VARCHAR(32),
  status VARCHAR(32) NOT NULL,
  completed_at BIGINT,
  sort_order BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX goals_owner_created ON goals (owner_id, created_at);
