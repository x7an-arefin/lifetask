CREATE TABLE email_outbox (
  id TEXT PRIMARY KEY,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  html TEXT NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL,
  next_attempt_at INTEGER NOT NULL,
  locked_at INTEGER,
  lock_token TEXT,
  provider TEXT,
  provider_message_id TEXT,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  accepted_at INTEGER,
  delivered_at INTEGER
);

CREATE INDEX email_outbox_due ON email_outbox (status, next_attempt_at);

CREATE INDEX email_outbox_provider_message ON email_outbox (provider_message_id);

CREATE TABLE email_events (
  event_key TEXT PRIMARY KEY,
  outbox_id TEXT,
  event_type TEXT NOT NULL,
  provider_message_id TEXT,
  received_at INTEGER NOT NULL
);

CREATE TABLE files (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX files_owner_created ON files (owner_id, created_at);
