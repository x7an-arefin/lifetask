CREATE TABLE contact_memories (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  contact_id VARCHAR(36) NOT NULL,
  memory_date VARCHAR(32) NOT NULL,
  kind VARCHAR(32) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  is_happy_memory TINYINT(1) NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX contact_memories_owner_created ON contact_memories (owner_id, created_at);
