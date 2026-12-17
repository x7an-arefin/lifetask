CREATE TABLE user_vaults (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  algorithm TEXT NOT NULL,
  kdf_algorithm TEXT NOT NULL,
  kdf_salt TEXT NOT NULL,
  public_key TEXT NOT NULL,
  encrypted_private_key TEXT,
  encrypted_private_key_nonce TEXT,
  recovery_kit_configured INTEGER NOT NULL,
  recovery_kit_verified_at INTEGER,
  inbound_email_alias TEXT,
  inbound_email_area_id TEXT,
  key_version INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX user_vaults_owner_created ON user_vaults (owner_id, created_at);
