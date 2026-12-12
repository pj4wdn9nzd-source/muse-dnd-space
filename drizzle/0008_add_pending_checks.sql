CREATE TABLE `pending_checks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text DEFAULT '' NOT NULL,
	`kind` text DEFAULT 'ability' NOT NULL,
	`roll_key` text DEFAULT '' NOT NULL,
	`ability` text DEFAULT '' NOT NULL,
	`dc` integer,
	`character_name` text DEFAULT '' NOT NULL,
	`story_entry_id` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
