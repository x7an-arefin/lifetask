CREATE TABLE habit_groups (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT,
  is_collapsed INTEGER NOT NULL,
  sort_order INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX habit_groups_owner_created ON habit_groups (owner_id, created_at);
