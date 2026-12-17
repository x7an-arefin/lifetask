CREATE TABLE wellbeing_checkins (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  checkin_date VARCHAR(32) NOT NULL,
  mood_score BIGINT,
  energy_score BIGINT,
  stress_score BIGINT,
  emotions_json MEDIUMTEXT,
  note MEDIUMTEXT,
  is_encrypted TINYINT(1) NOT NULL,
  encryption_nonce VARCHAR(64),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX wellbeing_checkins_owner_created ON wellbeing_checkins (owner_id, created_at);
