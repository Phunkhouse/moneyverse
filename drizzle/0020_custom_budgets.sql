CREATE TABLE `custom_budget` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`icon` text NOT NULL,
	`color` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `custom_budget_user_idx` ON `custom_budget` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `custom_budget_id_user_unique` ON `custom_budget` (`id`,`user_id`);--> statement-breakpoint
CREATE TABLE `custom_budget_amount` (
	`budget_id` text NOT NULL,
	`user_id` text NOT NULL,
	`valid_from` text NOT NULL,
	`amount_minor` integer NOT NULL,
	PRIMARY KEY(`budget_id`, `valid_from`),
	FOREIGN KEY (`budget_id`,`user_id`) REFERENCES `custom_budget`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "custom_budget_amount_minor" CHECK("custom_budget_amount"."amount_minor" >= 0)
);
--> statement-breakpoint
CREATE INDEX `custom_budget_amount_user_idx` ON `custom_budget_amount` (`user_id`);--> statement-breakpoint
CREATE TABLE `custom_budget_category` (
	`category_id` text PRIMARY KEY NOT NULL,
	`budget_id` text NOT NULL,
	`user_id` text NOT NULL,
	`category_kind` text DEFAULT 'expense' NOT NULL,
	FOREIGN KEY (`budget_id`,`user_id`) REFERENCES `custom_budget`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`,`user_id`,`category_kind`) REFERENCES `category`(`id`,`user_id`,`kind`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "custom_budget_category_kind" CHECK("custom_budget_category"."category_kind" = 'expense')
);
--> statement-breakpoint
CREATE INDEX `custom_budget_category_budget_idx` ON `custom_budget_category` (`budget_id`);--> statement-breakpoint
CREATE INDEX `custom_budget_category_user_idx` ON `custom_budget_category` (`user_id`);--> statement-breakpoint
-- Today's budgets become custom ones (hand-added), by the rules of convertCategoryBudgets() in
-- budgets.ts; a test holds the two together. Each keeps its category's id, so the steps below can pair
-- them. The old table stays for a rollback (ADR 0021).
INSERT INTO `custom_budget` (`id`, `user_id`, `name`, `icon`, `color`)
SELECT c.`id`, c.`user_id`, c.`name`, c.`icon`, coalesce(
  c.`color`,
  main.`color`,
  -- By the icon, as ICON_COLORS in types.ts.
  CASE
    WHEN coalesce(main.`icon`, c.`icon`) IN ('wallet', 'coin', 'gold', 'cutlery', 'cup', 'key', 'bolt', 'star') THEN 'ochre'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('card', 'home', 'flame', 'suitcase', 'heart', 'flag') THEN 'terra'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('cash', 'trend', 'bank', 'building', 'car', 'train', 'shield', 'laptop') THEN 'slate'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('euro', 'repeat', 'bag', 'scissors', 'umbrella', 'ticket') THEN 'plum'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('safe', 'shirt', 'dumbbell', 'school', 'gamepad') THEN 'indigo'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('percent', 'sofa', 'medical', 'book') THEN 'teal'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('receipt', 'contract', 'lend', 'box', 'paw', 'briefcase') THEN 'clay'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('glass', 'gift', 'pill', 'pram', 'music') THEN 'rose'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('wrench', 'camera', 'dots') THEN 'stone'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('drop', 'plane', 'people', 'phone', 'cloud') THEN 'sky'
    WHEN coalesce(main.`icon`, c.`icon`) IN ('plant', 'fuel') THEN 'olive'
    ELSE 'sage'
  END
)
FROM `category` c
LEFT JOIN `category` main ON main.`id` = c.`parent_id`
WHERE EXISTS (SELECT 1 FROM `budget` b WHERE b.`category_id` = c.`id` AND b.`amount_minor` > 0)
  -- An archived subcategory's did not count beside its main one's.
  AND NOT (
    c.`archived` = 1
    AND EXISTS (SELECT 1 FROM `budget` b WHERE b.`category_id` = c.`parent_id` AND b.`amount_minor` > 0)
  );--> statement-breakpoint
-- In every month where a main category's or a subcategory's amount changed, the main one's less theirs.
INSERT INTO `custom_budget_amount` (`budget_id`, `user_id`, `valid_from`, `amount_minor`)
SELECT m.`id`, m.`user_id`, m.`valid_from`, max(0,
  (SELECT b.`amount_minor` FROM `budget` b
    WHERE b.`category_id` = m.`id` AND b.`valid_from` <= m.`valid_from`
    ORDER BY b.`valid_from` DESC LIMIT 1)
  - coalesce((
    SELECT sum((SELECT b.`amount_minor` FROM `budget` b
      WHERE b.`category_id` = sub.`id` AND b.`valid_from` <= m.`valid_from`
      ORDER BY b.`valid_from` DESC LIMIT 1))
    FROM `category` sub JOIN `custom_budget` part ON part.`id` = sub.`id`
    WHERE sub.`parent_id` = m.`id`
  ), 0)
)
FROM (
  SELECT DISTINCT cb.`id`, cb.`user_id`, b.`valid_from`
  FROM `custom_budget` cb
  JOIN `category` c ON c.`id` = cb.`id` OR c.`parent_id` = cb.`id`
  JOIN `custom_budget` kept ON kept.`id` = c.`id`
  JOIN `budget` b ON b.`category_id` = c.`id`
) m
WHERE EXISTS (SELECT 1 FROM `budget` b WHERE b.`category_id` = m.`id` AND b.`valid_from` <= m.`valid_from`);--> statement-breakpoint
-- A main one with nothing left in any month was only the sum of its parts.
DELETE FROM `custom_budget_amount` WHERE `budget_id` NOT IN (
  SELECT `budget_id` FROM `custom_budget_amount` WHERE `amount_minor` > 0
);--> statement-breakpoint
DELETE FROM `custom_budget` WHERE `id` NOT IN (SELECT `budget_id` FROM `custom_budget_amount`);--> statement-breakpoint
INSERT INTO `custom_budget_category` (`category_id`, `budget_id`, `user_id`)
SELECT `id`, `id`, `user_id` FROM `custom_budget`;
