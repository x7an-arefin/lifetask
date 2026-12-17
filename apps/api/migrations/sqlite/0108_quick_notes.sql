CREATE TABLE quick_notes (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  content TEXT NOT NULL,
  last_promoted_target TEXT,
  last_promoted_id TEXT,
  last_promoted_at INTEGER,
  revision INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX quick_notes_owner_created ON quick_notes (owner_id, created_at);
