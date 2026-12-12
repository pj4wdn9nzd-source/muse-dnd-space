ALTER TABLE `story_entries` ADD COLUMN `dice_roll_id` integer;
--> statement-breakpoint
UPDATE `story_entries`
SET `dice_roll_id` = (
  SELECT `dr`.`id` FROM `dice_rolls` AS `dr`
  WHERE (SELECT COUNT(*) FROM `dice_rolls` AS `dr2` WHERE `dr2`.`id` <= `dr`.`id`)
      = (SELECT COUNT(*) FROM `story_entries` AS `se2` WHERE `se2`.`kind` = 'dice' AND `se2`.`id` <= `story_entries`.`id`)
    AND substr(`story_entries`.`content`, 1, length(`dr`.`notation`)) = `dr`.`notation`
    AND (instr(`story_entries`.`content`, '= ' || `dr`.`total` || ',') > 0
         OR `story_entries`.`content` LIKE '%= ' || `dr`.`total`)
)
WHERE `kind` = 'dice';
