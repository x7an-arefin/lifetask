CREATE TABLE areas (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  name VARCHAR(500) NOT NULL,
  description MEDIUMTEXT,
  icon VARCHAR(64),
  color VARCHAR(32) NOT NULL,
  workflow VARCHAR(32) NOT NULL,
  default_section VARCHAR(32) NOT NULL,
  wip_limit BIGINT,
  show_badge_count TINYINT(1) NOT NULL,
  is_inbox TINYINT(1) NOT NULL,
  is_archived TINYINT(1) NOT NULL,
  sort_order BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX areas_owner_created ON areas (owner_id, created_at);
