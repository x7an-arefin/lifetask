CREATE TABLE habits (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  group_id TEXT,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT NOT NULL,
  period TEXT NOT NULL,
  tracking_mode TEXT NOT NULL,
  target_count INTEGER NOT NULL,
  polarity TEXT NOT NULL,
  days_of_week TEXT NOT NULL,
  scheduled_time TEXT,
  time_needed_minutes INTEGER,
  reminder_times_json TEXT,
  current_streak INTEGER NOT NULL,
  record_streak INTEGER NOT NULL,
  is_archived INTEGER NOT NULL,
  sort_order INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX habits_owner_created ON habits (owner_id, created_at);
