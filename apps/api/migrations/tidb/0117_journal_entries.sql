CREATE TABLE journal_entries (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  entry_date VARCHAR(32) NOT NULL,
  year_month VARCHAR(32) NOT NULL,
  year VARCHAR(32) NOT NULL,
  title VARCHAR(500),
  content MEDIUMTEXT NOT NULL,
  is_happy_memory TINYINT(1) NOT NULL,
  happy_memory_excerpt VARCHAR(1000),
  template_id VARCHAR(36),
  source VARCHAR(64),
  source_id VARCHAR(255),
  word_count BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX journal_entries_owner_created ON journal_entries (owner_id, created_at);
