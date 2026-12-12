ALTER TABLE `memory_beats` ADD COLUMN `speaker` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `memory_beats` ADD COLUMN `quest_ids` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
ALTER TABLE `memory_beats` ADD COLUMN `npc_ids` text DEFAULT '[]' NOT NULL;
--> statement-breakpoint
CREATE TABLE `memory_supersession_register` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fact_key` text DEFAULT '' NOT NULL,
	`subject` text DEFAULT '' NOT NULL,
	`predicate` text DEFAULT '' NOT NULL,
	`old_value` text DEFAULT '' NOT NULL,
	`new_value` text DEFAULT '' NOT NULL,
	`source_entry_id` integer DEFAULT 0 NOT NULL,
	`source_action` text DEFAULT '' NOT NULL,
	`successor_id` integer,
	`is_slip` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `memory_skim_results` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`checked_at` integer NOT NULL,
	`beats_checked` integer DEFAULT 0 NOT NULL,
	`beats_missing_visibility` integer DEFAULT 0 NOT NULL,
	`new_beats_checked` integer DEFAULT 0 NOT NULL,
	`new_beats_missing_fields` integer DEFAULT 0 NOT NULL,
	`register_rows` integer DEFAULT 0 NOT NULL,
	`broken_pointers` integer DEFAULT 0 NOT NULL,
	`canaries_checked` integer DEFAULT 0 NOT NULL,
	`canary_hits` integer DEFAULT 0 NOT NULL,
	`verdict` text DEFAULT '' NOT NULL,
	`detail` text DEFAULT '' NOT NULL
);
