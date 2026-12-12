ALTER TABLE `story_entries` ADD COLUMN `narration_status` text DEFAULT 'none' NOT NULL;
--> statement-breakpoint
ALTER TABLE `story_entries` ADD COLUMN `narration_blob_key` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `story_entries` ADD COLUMN `narration_bytes` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `story_entries` ADD COLUMN `narration_requested_at` integer;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `narration_enabled` integer DEFAULT 1 NOT NULL;
