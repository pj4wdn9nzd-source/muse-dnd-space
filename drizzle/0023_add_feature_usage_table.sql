CREATE TABLE `feature_usage` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`control_key` text DEFAULT '' NOT NULL,
	`control_label` text DEFAULT '' NOT NULL,
	`section` text DEFAULT '' NOT NULL,
	`tap_zone` text DEFAULT '' NOT NULL,
	`tapped_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
