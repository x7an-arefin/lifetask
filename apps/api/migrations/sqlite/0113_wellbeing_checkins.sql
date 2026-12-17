CREATE TABLE wellbeing_checkins (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  checkin_date TEXT NOT NULL,
  mood_score INTEGER,
  energy_score INTEGER,
  stress_score INTEGER,
  emotions_json TEXT,
  note TEXT,
  is_encrypted INTEGER NOT NULL,
  encryption_nonce TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX wellbeing_checkins_owner_created ON wellbeing_checkins (owner_id, created_at);
