CREATE TABLE user_vaults (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  algorithm VARCHAR(64) NOT NULL,
  kdf_algorithm VARCHAR(32) NOT NULL,
  kdf_salt VARCHAR(128) NOT NULL,
  public_key VARCHAR(256) NOT NULL,
  encrypted_private_key MEDIUMTEXT,
  encrypted_private_key_nonce VARCHAR(64),
  recovery_kit_configured TINYINT(1) NOT NULL,
  recovery_kit_verified_at BIGINT,
  inbound_email_alias VARCHAR(96),
  inbound_email_area_id VARCHAR(36),
  key_version BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX user_vaults_owner_created ON user_vaults (owner_id, created_at);
