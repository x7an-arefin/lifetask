CREATE TABLE access_tokens (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  token_prefix VARCHAR(32) NOT NULL,
  token_hash VARCHAR(64) NOT NULL,
  scopes VARCHAR(255) NOT NULL,
  last_used_at BIGINT,
  expires_at BIGINT,
  is_revoked TINYINT(1) NOT NULL,
  revoked_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX access_tokens_owner_created ON access_tokens (owner_id, created_at);

CREATE UNIQUE INDEX access_tokens_token_hash_unique ON access_tokens (token_hash);
