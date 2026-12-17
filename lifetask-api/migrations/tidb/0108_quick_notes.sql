CREATE TABLE quick_notes (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  last_promoted_target VARCHAR(32),
  last_promoted_id VARCHAR(36),
  last_promoted_at BIGINT,
  revision BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX quick_notes_owner_created ON quick_notes (owner_id, created_at);
