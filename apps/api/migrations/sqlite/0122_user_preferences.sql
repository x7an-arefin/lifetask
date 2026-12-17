CREATE TABLE user_preferences (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  appearance TEXT NOT NULL,
  light_accent_color TEXT NOT NULL,
  default_task_time_block_minutes INTEGER NOT NULL,
  default_focus_minutes INTEGER NOT NULL,
  wip_limit INTEGER NOT NULL,
  highlight_next_urgent INTEGER NOT NULL,
  show_area_badges INTEGER NOT NULL,
  timer_bell_enabled INTEGER NOT NULL,
  extract_task_links INTEGER NOT NULL,
  dim_sidebar_when_idle INTEGER NOT NULL,
  habit_grid_density TEXT NOT NULL,
  mood_timeframe TEXT NOT NULL,
  journal_pin_locked INTEGER NOT NULL,
  journal_pin_hash TEXT,
  contacts_pin_locked INTEGER NOT NULL,
  contacts_pin_hash TEXT,
  sync_mode TEXT NOT NULL,
  sync_server_url TEXT,
  weather_location TEXT,
  weather_unit TEXT NOT NULL,
  timezone TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX user_preferences_owner_created ON user_preferences (owner_id, created_at);
