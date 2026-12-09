ALTER TABLE `campaign_state` ADD COLUMN `current_weather` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `time_of_day` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `scene_images` ADD COLUMN `weather` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `scene_images` ADD COLUMN `time_of_day` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `scene_images` ADD COLUMN `sounds` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `scene_images` ADD COLUMN `smells` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `scene_images` ADD COLUMN `mood` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `scene_images` ADD COLUMN `light` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `story_entries` ADD COLUMN `scene_snapshot` text DEFAULT '' NOT NULL;
