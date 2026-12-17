CREATE TABLE email_outbox (
  id VARCHAR(36) PRIMARY KEY,
  recipient VARCHAR(998) NOT NULL,
  subject VARCHAR(998) NOT NULL,
  html MEDIUMTEXT NOT NULL,
  category VARCHAR(191) NOT NULL,
  status VARCHAR(191) NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL,
  next_attempt_at BIGINT NOT NULL,
  locked_at BIGINT,
  lock_token VARCHAR(36),
  provider VARCHAR(191),
  provider_message_id VARCHAR(191),
  last_error VARCHAR(998),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  accepted_at BIGINT,
  delivered_at BIGINT
);

CREATE INDEX email_outbox_due ON email_outbox (status, next_attempt_at);

CREATE INDEX email_outbox_provider_message ON email_outbox (provider_message_id);

CREATE TABLE email_events (
  event_key VARCHAR(191) PRIMARY KEY,
  outbox_id VARCHAR(36),
  event_type VARCHAR(191) NOT NULL,
  provider_message_id VARCHAR(191),
  received_at BIGINT NOT NULL
);

CREATE TABLE files (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(191) NOT NULL,
  storage_key VARCHAR(998) NOT NULL,
  filename VARCHAR(998) NOT NULL,
  content_type VARCHAR(191) NOT NULL,
  size_bytes BIGINT NOT NULL,
  status VARCHAR(191) NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX files_owner_created ON files (owner_id, created_at);
