CREATE TABLE scene_images (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  location_key TEXT NOT NULL DEFAULT '',
  location_name TEXT NOT NULL DEFAULT '',
  blob_key TEXT NOT NULL,
  prompt TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
