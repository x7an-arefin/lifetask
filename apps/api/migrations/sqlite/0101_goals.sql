CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  area_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  due_date TEXT,
  status TEXT NOT NULL,
  completed_at INTEGER,
  sort_order INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX goals_owner_created ON goals (owner_id, created_at);
