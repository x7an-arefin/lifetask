CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  notebook_id TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  tags_json TEXT,
  is_pinned INTEGER NOT NULL,
  is_template INTEGER NOT NULL,
  is_archived INTEGER NOT NULL,
  calendar_event_id TEXT,
  source TEXT,
  source_id TEXT,
  word_count INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX notes_owner_created ON notes (owner_id, created_at);
