ALTER TABLE `campaign_state` ADD COLUMN `combat_reactions` text DEFAULT '{}' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `pending_reaction` text DEFAULT '' NOT NULL;
