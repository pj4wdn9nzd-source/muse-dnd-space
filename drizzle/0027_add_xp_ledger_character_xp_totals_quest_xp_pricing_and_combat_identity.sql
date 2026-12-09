ALTER TABLE `characters` ADD COLUMN `xp_total` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `quests` ADD COLUMN `xp_value` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `quests` ADD COLUMN `xp_band` text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE `campaign_state` ADD COLUMN `combat_id` text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE TABLE `xp_ledger` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`character_id` integer NOT NULL,
	`amount` integer DEFAULT 0 NOT NULL,
	`type` text DEFAULT 'story' NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`source_key` text DEFAULT '' NOT NULL,
	`created_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `xp_ledger_character_source_key` ON `xp_ledger` (`character_id`, `source_key`) WHERE `source_key` <> '';
--> statement-breakpoint
INSERT INTO `xp_ledger` (`character_id`, `amount`, `type`, `source`, `source_key`, `created_at`)
SELECT `id`,
	CASE `level`
		WHEN 2 THEN 300 WHEN 3 THEN 900 WHEN 4 THEN 2700 WHEN 5 THEN 6500
		WHEN 6 THEN 14000 WHEN 7 THEN 23000 WHEN 8 THEN 34000 WHEN 9 THEN 48000
		WHEN 10 THEN 64000 WHEN 11 THEN 85000 WHEN 12 THEN 100000 WHEN 13 THEN 120000
		WHEN 14 THEN 140000 WHEN 15 THEN 165000 WHEN 16 THEN 195000 WHEN 17 THEN 225000
		WHEN 18 THEN 265000 WHEN 19 THEN 305000 WHEN 20 THEN 355000
		ELSE 0 END,
	'starting',
	'Starting XP: the floor for this character''s level under SRD 5.2.1 counting XP',
	'starting',
	CAST(strftime('%s', 'now') AS INTEGER) * 1000
FROM `characters`
WHERE `level` >= 2
	AND NOT EXISTS (SELECT 1 FROM `xp_ledger` WHERE `xp_ledger`.`character_id` = `characters`.`id`);
--> statement-breakpoint
UPDATE `characters` SET `xp_total` = COALESCE((SELECT SUM(`amount`) FROM `xp_ledger` WHERE `xp_ledger`.`character_id` = `characters`.`id`), 0);
