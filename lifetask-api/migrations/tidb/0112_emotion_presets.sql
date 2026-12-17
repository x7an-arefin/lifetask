CREATE TABLE emotion_presets (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  slug VARCHAR(64) NOT NULL,
  name VARCHAR(64) NOT NULL,
  category VARCHAR(32) NOT NULL,
  valence VARCHAR(32) NOT NULL,
  intensity BIGINT NOT NULL,
  emoji VARCHAR(32),
  sort_order BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX emotion_presets_owner_created ON emotion_presets (owner_id, created_at);

CREATE UNIQUE INDEX emotion_presets_slug_unique ON emotion_presets (slug);
