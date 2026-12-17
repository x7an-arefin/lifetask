CREATE TABLE public_notes (
  id VARCHAR(36) PRIMARY KEY,
  owner_id VARCHAR(64) NOT NULL,
  note_id VARCHAR(36) NOT NULL,
  share_slug VARCHAR(96) NOT NULL,
  title VARCHAR(500) NOT NULL,
  content MEDIUMTEXT NOT NULL,
  is_active TINYINT(1) NOT NULL,
  expires_at BIGINT,
  view_count BIGINT NOT NULL,
  published_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX public_notes_owner_created ON public_notes (owner_id, created_at);

CREATE UNIQUE INDEX public_notes_share_slug_unique ON public_notes (share_slug);
