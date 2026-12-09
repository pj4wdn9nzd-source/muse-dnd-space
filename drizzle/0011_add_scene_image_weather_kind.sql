ALTER TABLE `scene_images` ADD COLUMN `weather_kind` text DEFAULT '' NOT NULL;
--> statement-breakpoint
UPDATE `scene_images` SET `weather_kind` = CASE
  WHEN lower(weather) LIKE '%storm%' OR lower(weather) LIKE '%tempest%' OR lower(weather) LIKE '%gale%' THEN 'storm'
  WHEN lower(weather) LIKE '%drizzle%' THEN 'drizzle'
  WHEN lower(weather) LIKE '%rain%' OR lower(weather) LIKE '%shower%' OR lower(weather) LIKE '%downpour%' THEN 'rain'
  WHEN lower(weather) LIKE '%snow%' OR lower(weather) LIKE '%blizzard%' OR lower(weather) LIKE '%hail%' THEN 'snow'
  WHEN lower(weather) LIKE '%fog%' OR lower(weather) LIKE '%mist%' THEN 'fog'
  WHEN lower(weather) LIKE '%clear%' OR lower(weather) LIKE '%sunshine%' OR lower(weather) LIKE '%sunny%' OR lower(weather) LIKE '%fair%' THEN 'clear'
  WHEN lower(weather) LIKE '%wind%' OR lower(weather) LIKE '%breeze%' OR lower(weather) LIKE '%gust%' THEN 'wind'
  ELSE ''
END;
