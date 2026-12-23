ALTER TABLE `category` ADD `color` text;--> statement-breakpoint
-- Subcategories keep the colour they had by their icon (hand-added), as ICON_COLORS in types.ts;
-- without one they would take their main category's.
UPDATE `category` SET `color` = CASE
  WHEN `icon` IN ('wallet', 'coin', 'gold', 'cutlery', 'cup', 'key', 'bolt', 'star') THEN 'ochre'
  WHEN `icon` IN ('card', 'home', 'flame', 'suitcase', 'heart', 'flag') THEN 'terra'
  WHEN `icon` IN ('cash', 'trend', 'bank', 'building', 'car', 'train', 'shield', 'laptop') THEN 'slate'
  WHEN `icon` IN ('euro', 'repeat', 'bag', 'scissors', 'umbrella', 'ticket') THEN 'plum'
  WHEN `icon` IN ('safe', 'shirt', 'dumbbell', 'school', 'gamepad') THEN 'indigo'
  WHEN `icon` IN ('percent', 'sofa', 'medical', 'book') THEN 'teal'
  WHEN `icon` IN ('receipt', 'contract', 'lend', 'box', 'paw', 'briefcase') THEN 'clay'
  WHEN `icon` IN ('glass', 'gift', 'pill', 'pram', 'music') THEN 'rose'
  WHEN `icon` IN ('wrench', 'camera', 'dots') THEN 'stone'
  WHEN `icon` IN ('drop', 'plane', 'people', 'phone', 'cloud') THEN 'sky'
  WHEN `icon` IN ('plant', 'fuel') THEN 'olive'
  ELSE 'sage'
END WHERE `parent_id` IS NOT NULL;
