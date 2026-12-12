CREATE TABLE `world_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source_key` text DEFAULT '' NOT NULL,
	`headline` text DEFAULT '' NOT NULL,
	`detail` text DEFAULT '' NOT NULL,
	`place_name` text DEFAULT '' NOT NULL,
	`visibility` text DEFAULT 'public' NOT NULL,
	`knowers` text DEFAULT '[]' NOT NULL,
	`day_count` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL
);
