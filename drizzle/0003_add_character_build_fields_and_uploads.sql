ALTER TABLE characters ADD COLUMN skills TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE characters ADD COLUMN spells TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE characters ADD COLUMN equipment TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE characters ADD COLUMN build_status TEXT NOT NULL DEFAULT 'built';
--> statement-breakpoint
ALTER TABLE characters ADD COLUMN build_source TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE character_uploads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  character_id INTEGER,
  file_name TEXT NOT NULL DEFAULT '',
  blob_key TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  status TEXT NOT NULL DEFAULT 'awaiting_review',
  created_at INTEGER NOT NULL
);
