CREATE TABLE journal_entries (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  entry_date TEXT NOT NULL,
  year_month TEXT NOT NULL,
  year TEXT NOT NULL,
  title TEXT,
  content TEXT NOT NULL,
  is_happy_memory INTEGER NOT NULL,
  happy_memory_excerpt TEXT,
  template_id TEXT,
  source TEXT,
  source_id TEXT,
  word_count INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX journal_entries_owner_created ON journal_entries (owner_id, created_at);
