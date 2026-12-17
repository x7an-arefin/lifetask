CREATE TABLE focus_sessions (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  task_id VARCHAR(36) NOT NULL,
  area_id VARCHAR(36) NOT NULL,
  duration_minutes BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL,
  started_at BIGINT NOT NULL,
  ends_at BIGINT NOT NULL,
  paused_remaining_ms BIGINT,
  ended_at BIGINT,
  device_label VARCHAR(120),
  bell_enabled TINYINT(1) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX focus_sessions_owner_created ON focus_sessions (owner_id, created_at);
