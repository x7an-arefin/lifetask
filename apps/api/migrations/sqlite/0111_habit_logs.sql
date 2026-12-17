CREATE TABLE habit_logs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  habit_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  week_key TEXT NOT NULL,
  count INTEGER NOT NULL,
  status TEXT NOT NULL,
  note TEXT,
  source TEXT,
  logged_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX habit_logs_owner_created ON habit_logs (owner_id, created_at);
