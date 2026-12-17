CREATE TABLE time_blocks (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  item_id TEXT,
  title TEXT,
  block_date TEXT NOT NULL,
  start_minute INTEGER NOT NULL,
  duration_minutes INTEGER NOT NULL,
  color TEXT NOT NULL,
  status TEXT NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX time_blocks_owner_created ON time_blocks (owner_id, created_at);
