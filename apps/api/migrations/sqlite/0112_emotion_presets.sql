CREATE TABLE emotion_presets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  valence TEXT NOT NULL,
  intensity INTEGER NOT NULL,
  emoji TEXT,
  sort_order INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX emotion_presets_owner_created ON emotion_presets (owner_id, created_at);

CREATE UNIQUE INDEX emotion_presets_slug_unique ON emotion_presets (slug);
