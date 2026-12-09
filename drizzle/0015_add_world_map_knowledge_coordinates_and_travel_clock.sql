ALTER TABLE `locations` ADD COLUMN `knowledge_level` text DEFAULT 'unknown' NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `knowledge_source` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `map_x` integer DEFAULT 500 NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `map_y` integer DEFAULT 500 NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `kind` text DEFAULT 'town' NOT NULL;
--> statement-breakpoint
ALTER TABLE `locations` ADD COLUMN `region` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `day_count` integer DEFAULT 1 NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `journey_trail` text DEFAULT '[]' NOT NULL;
