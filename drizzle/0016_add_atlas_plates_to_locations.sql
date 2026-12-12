ALTER TABLE `locations` ADD COLUMN `plate` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `plate_x` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `plate_y` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `atlas_seeded` integer DEFAULT 0 NOT NULL;
