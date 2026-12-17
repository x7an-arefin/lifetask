CREATE TABLE focus_sessions (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  area_id TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  status TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL,
  paused_remaining_ms INTEGER,
  ended_at INTEGER,
  device_label TEXT,
  bell_enabled INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX focus_sessions_owner_created ON focus_sessions (owner_id, created_at);
