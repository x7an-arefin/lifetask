CREATE TABLE contact_memories (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  contact_id TEXT NOT NULL,
  memory_date TEXT NOT NULL,
  kind TEXT NOT NULL,
  content TEXT NOT NULL,
  is_happy_memory INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX contact_memories_owner_created ON contact_memories (owner_id, created_at);
