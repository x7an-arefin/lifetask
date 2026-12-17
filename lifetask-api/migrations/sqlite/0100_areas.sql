CREATE TABLE areas (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT NOT NULL,
  workflow TEXT NOT NULL,
  default_section TEXT NOT NULL,
  wip_limit INTEGER,
  show_badge_count INTEGER NOT NULL,
  is_inbox INTEGER NOT NULL,
  is_archived INTEGER NOT NULL,
  sort_order INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX areas_owner_created ON areas (owner_id, created_at);
