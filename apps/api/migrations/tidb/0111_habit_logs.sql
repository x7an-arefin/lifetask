CREATE TABLE habit_logs (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  habit_id VARCHAR(36) NOT NULL,
  log_date VARCHAR(32) NOT NULL,
  week_key VARCHAR(32) NOT NULL,
  count BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL,
  note VARCHAR(500),
  source VARCHAR(32),
  logged_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX habit_logs_owner_created ON habit_logs (owner_id, created_at);
