CREATE TABLE `character_resources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`character_id` integer NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`kind` text DEFAULT 'counter' NOT NULL,
	`spell_level` integer DEFAULT 0 NOT NULL,
	`max_uses` integer DEFAULT 1 NOT NULL,
	`used` integer DEFAULT 0 NOT NULL,
	`reset_on` text DEFAULT 'long' NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `character_play_state` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`character_id` integer NOT NULL,
	`gold` integer DEFAULT 0 NOT NULL,
	`conditions` text DEFAULT '[]' NOT NULL,
	`concentrating_on` text DEFAULT '' NOT NULL,
	`prepared_spells` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `combat_active` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `combat_round` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `combat_turn` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `combatants` text DEFAULT '[]' NOT NULL;
