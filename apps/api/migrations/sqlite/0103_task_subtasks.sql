CREATE TABLE task_subtasks (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  task_id TEXT NOT NULL,
  parent_subtask_id TEXT,
  title TEXT NOT NULL,
  is_completed INTEGER NOT NULL,
  completed_at INTEGER,
  sort_order INTEGER NOT NULL,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX task_subtasks_owner_created ON task_subtasks (owner_id, created_at);
