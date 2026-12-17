CREATE TABLE user_preferences (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  appearance VARCHAR(32) NOT NULL,
  light_accent_color VARCHAR(32) NOT NULL,
  default_task_time_block_minutes BIGINT NOT NULL,
  default_focus_minutes BIGINT NOT NULL,
  wip_limit BIGINT NOT NULL,
  highlight_next_urgent TINYINT(1) NOT NULL,
  show_area_badges TINYINT(1) NOT NULL,
  timer_bell_enabled TINYINT(1) NOT NULL,
  extract_task_links TINYINT(1) NOT NULL,
  dim_sidebar_when_idle TINYINT(1) NOT NULL,
  habit_grid_density VARCHAR(32) NOT NULL,
  mood_timeframe VARCHAR(32) NOT NULL,
  journal_pin_locked TINYINT(1) NOT NULL,
  journal_pin_hash VARCHAR(128),
  contacts_pin_locked TINYINT(1) NOT NULL,
  contacts_pin_hash VARCHAR(128),
  sync_mode VARCHAR(32) NOT NULL,
  sync_server_url VARCHAR(500),
  weather_location VARCHAR(120),
  weather_unit VARCHAR(32) NOT NULL,
  timezone VARCHAR(64) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX user_preferences_owner_created ON user_preferences (owner_id, created_at);
