ALTER TABLE `campaign_state` ADD COLUMN `season` text DEFAULT 'Autumn' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_mode` text DEFAULT 'dynamic' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_lock_label` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_lock_kind` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_lock_reason` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_lock_quest` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_lock_location` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_roll_day` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `weather_roll_location` text DEFAULT '' NOT NULL;
