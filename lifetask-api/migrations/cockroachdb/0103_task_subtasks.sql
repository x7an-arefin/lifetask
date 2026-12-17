CREATE TABLE task_subtasks (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  task_id VARCHAR(36) NOT NULL,
  parent_subtask_id VARCHAR(36),
  title VARCHAR(1000) NOT NULL,
  is_completed BOOLEAN NOT NULL,
  completed_at BIGINT,
  sort_order BIGINT NOT NULL,
  is_encrypted BOOLEAN NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX task_subtasks_owner_created ON task_subtasks (owner_id, created_at);
