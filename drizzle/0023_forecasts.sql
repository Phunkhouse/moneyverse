CREATE TABLE `forecast` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`category_id` text NOT NULL,
	`category_kind` text DEFAULT 'expense' NOT NULL,
	`compared_with` text NOT NULL,
	`starts_on` text NOT NULL,
	`months` integer NOT NULL,
	`repeats` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`,`user_id`,`category_kind`) REFERENCES `category`(`id`,`user_id`,`kind`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "forecast_category_kind" CHECK("forecast"."category_kind" = 'expense'),
	CONSTRAINT "forecast_months" CHECK("forecast"."months" between 1 and 24)
);
--> statement-breakpoint
CREATE INDEX `forecast_user_idx` ON `forecast` (`user_id`);--> statement-breakpoint
CREATE INDEX `forecast_category_idx` ON `forecast` (`category_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `forecast_id_user_unique` ON `forecast` (`id`,`user_id`);--> statement-breakpoint
CREATE TABLE `forecast_cost` (
	`forecast_id` text NOT NULL,
	`user_id` text NOT NULL,
	`valid_from` text NOT NULL,
	`amount_minor` integer NOT NULL,
	PRIMARY KEY(`forecast_id`, `valid_from`),
	FOREIGN KEY (`forecast_id`,`user_id`) REFERENCES `forecast`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "forecast_cost_amount_minor" CHECK("forecast_cost"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE INDEX `forecast_cost_user_idx` ON `forecast_cost` (`user_id`);