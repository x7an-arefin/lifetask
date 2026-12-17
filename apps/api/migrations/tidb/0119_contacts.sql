CREATE TABLE contacts (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  first_name VARCHAR(255) NOT NULL,
  last_name VARCHAR(255),
  nickname VARCHAR(255),
  avatar_file_id VARCHAR(36),
  avatar_color VARCHAR(32) NOT NULL,
  category VARCHAR(64) NOT NULL,
  intention VARCHAR(32) NOT NULL,
  reconnect_cadence VARCHAR(120),
  reconnect_interval_days BIGINT,
  last_connected_at BIGINT,
  next_reconnect_at BIGINT,
  birthday VARCHAR(32),
  custom_fields_json MEDIUMTEXT,
  is_archived TINYINT(1) NOT NULL,
  source VARCHAR(64),
  source_id VARCHAR(255),
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX contacts_owner_created ON contacts (owner_id, created_at);
