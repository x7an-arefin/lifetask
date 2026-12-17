CREATE TABLE habits (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  group_id VARCHAR(36),
  name VARCHAR(500) NOT NULL,
  description MEDIUMTEXT,
  color VARCHAR(32) NOT NULL,
  period VARCHAR(32) NOT NULL,
  tracking_mode VARCHAR(32) NOT NULL,
  target_count BIGINT NOT NULL,
  polarity VARCHAR(32) NOT NULL,
  days_of_week VARCHAR(64) NOT NULL,
  scheduled_time VARCHAR(32),
  time_needed_minutes BIGINT,
  reminder_times_json VARCHAR(500),
  current_streak BIGINT NOT NULL,
  record_streak BIGINT NOT NULL,
  is_archived TINYINT(1) NOT NULL,
  sort_order BIGINT NOT NULL,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX habits_owner_created ON habits (owner_id, created_at);
