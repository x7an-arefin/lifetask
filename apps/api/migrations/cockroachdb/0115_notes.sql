CREATE TABLE notes (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  notebook_id VARCHAR(36),
  title VARCHAR(1000) NOT NULL,
  content TEXT NOT NULL,
  tags_json VARCHAR(2000),
  is_pinned BOOLEAN NOT NULL,
  is_template BOOLEAN NOT NULL,
  is_archived BOOLEAN NOT NULL,
  calendar_event_id VARCHAR(36),
  source VARCHAR(64),
  source_id VARCHAR(255),
  word_count BIGINT NOT NULL,
  is_encrypted BOOLEAN NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX notes_owner_created ON notes (owner_id, created_at);
