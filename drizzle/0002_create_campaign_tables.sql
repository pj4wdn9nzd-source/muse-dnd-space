DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE campaign_state (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL DEFAULT 'Untitled Campaign',
  setting TEXT NOT NULL DEFAULT '',
  premise TEXT NOT NULL DEFAULT '',
  current_location TEXT NOT NULL DEFAULT '',
  session_number INTEGER NOT NULL DEFAULT 1,
  resume_text TEXT NOT NULL DEFAULT '',
  next_beat TEXT NOT NULL DEFAULT '',
  dm_notes TEXT NOT NULL DEFAULT '',
  world_palette TEXT NOT NULL DEFAULT 'Grounded heroic fantasy',
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  player_name TEXT NOT NULL DEFAULT '',
  species TEXT NOT NULL DEFAULT '',
  char_class TEXT NOT NULL DEFAULT '',
  level INTEGER NOT NULL DEFAULT 1,
  hp_current INTEGER NOT NULL DEFAULT 10,
  hp_max INTEGER NOT NULL DEFAULT 10,
  armor_class INTEGER NOT NULL DEFAULT 10,
  str_score INTEGER NOT NULL DEFAULT 10,
  dex_score INTEGER NOT NULL DEFAULT 10,
  con_score INTEGER NOT NULL DEFAULT 10,
  int_score INTEGER NOT NULL DEFAULT 10,
  wis_score INTEGER NOT NULL DEFAULT 10,
  cha_score INTEGER NOT NULL DEFAULT 10,
  notes TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  giver TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE inventory_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  item_type TEXT NOT NULL DEFAULT 'gear',
  description TEXT NOT NULL DEFAULT '',
  owner_character_id INTEGER,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  visited INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE npcs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT '',
  location_name TEXT NOT NULL DEFAULT '',
  disposition TEXT NOT NULL DEFAULT 'unknown',
  description TEXT NOT NULL DEFAULT '',
  is_sealed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE story_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'narration',
  speaker TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE dice_rolls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  notation TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT '',
  character_name TEXT NOT NULL DEFAULT '',
  dice_results TEXT NOT NULL DEFAULT '[]',
  modifier INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  outcome_band TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
