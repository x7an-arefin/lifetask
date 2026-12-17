CREATE TABLE public_notes (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  note_id TEXT NOT NULL,
  share_slug TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_active INTEGER NOT NULL,
  expires_at INTEGER,
  view_count INTEGER NOT NULL,
  published_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX public_notes_owner_created ON public_notes (owner_id, created_at);

CREATE UNIQUE INDEX public_notes_share_slug_unique ON public_notes (share_slug);
