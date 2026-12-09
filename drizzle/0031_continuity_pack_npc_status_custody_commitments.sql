ALTER TABLE `npcs` ADD COLUMN `status` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD COLUMN `custody` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `inventory_items` ADD COLUMN `custodian` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE TABLE `commitments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`promiser` text DEFAULT '' NOT NULL,
	`promisee` text DEFAULT '' NOT NULL,
	`text` text DEFAULT '' NOT NULL,
	`deadline` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`source_entry_id` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
