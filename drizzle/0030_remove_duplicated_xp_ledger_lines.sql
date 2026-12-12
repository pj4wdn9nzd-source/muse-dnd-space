DELETE FROM story_entries
WHERE id IN (
  SELECT b.id
  FROM story_entries b
  JOIN story_entries a
    ON a.id = b.id - 2
   AND a.kind = 'system'
   AND a.content = b.content
  JOIN story_entries n
    ON n.id = b.id - 1
   AND n.kind = 'narration'
  WHERE b.kind = 'system'
    AND b.content LIKE 'Ledger: XP:%'
);
