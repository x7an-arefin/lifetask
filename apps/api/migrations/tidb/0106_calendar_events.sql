CREATE TABLE calendar_events (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  connection_id VARCHAR(36) NOT NULL,
  external_uid VARCHAR(255) NOT NULL,
  title VARCHAR(1000) NOT NULL,
  description MEDIUMTEXT,
  location VARCHAR(500),
  event_date VARCHAR(32) NOT NULL,
  start_at BIGINT NOT NULL,
  end_at BIGINT NOT NULL,
  is_all_day TINYINT(1) NOT NULL,
  video_provider VARCHAR(32),
  video_join_url VARCHAR(1000),
  meeting_note_id VARCHAR(36),
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX calendar_events_owner_created ON calendar_events (owner_id, created_at);
