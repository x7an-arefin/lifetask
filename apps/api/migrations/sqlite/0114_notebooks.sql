CREATE TABLE notebooks (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  sort_by TEXT NOT NULL,
  sort_order_dir TEXT NOT NULL,
  is_pin_locked INTEGER NOT NULL,
  pin_hash TEXT,
  sort_order INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX notebooks_owner_created ON notebooks (owner_id, created_at);
