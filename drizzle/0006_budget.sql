CREATE TABLE `budget` (
	`user_id` text NOT NULL,
	`category_id` text NOT NULL,
	`category_kind` text DEFAULT 'expense' NOT NULL,
	`valid_from` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	PRIMARY KEY(`category_id`, `valid_from`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`,`user_id`,`category_kind`) REFERENCES `category`(`id`,`user_id`,`kind`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "budget_kind" CHECK("budget"."category_kind" = 'expense'),
	CONSTRAINT "budget_amount" CHECK("budget"."amount_minor" >= 0)
);
--> statement-breakpoint
CREATE INDEX `budget_user_idx` ON `budget` (`user_id`);