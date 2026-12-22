CREATE TABLE `recurring` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`account_id` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`category_id` text,
	`category_kind` text,
	`to_account_id` text,
	`to_amount_minor` integer,
	`every_months` integer NOT NULL,
	`starts_on` text NOT NULL,
	`ended` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`,`user_id`) REFERENCES `money_account`(`id`,`user_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_account_id`,`user_id`) REFERENCES `money_account`(`id`,`user_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`category_id`,`user_id`,`category_kind`) REFERENCES `category`(`id`,`user_id`,`kind`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "recurring_amount_positive" CHECK("recurring"."amount_minor" > 0),
	CONSTRAINT "recurring_every" CHECK("recurring"."every_months" in (1, 3, 6, 12)),
	CONSTRAINT "recurring_shape" CHECK(("recurring"."kind" = 'transfer' and "recurring"."to_account_id" is not null and "recurring"."to_amount_minor" > 0 and "recurring"."category_id" is null and "recurring"."to_account_id" <> "recurring"."account_id")
        or ("recurring"."kind" <> 'transfer' and "recurring"."to_account_id" is null and "recurring"."to_amount_minor" is null and "recurring"."category_id" is not null and "recurring"."category_kind" = "recurring"."kind"))
);
--> statement-breakpoint
CREATE INDEX `recurring_user_idx` ON `recurring` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `recurring_id_user_unique` ON `recurring` (`id`,`user_id`);--> statement-breakpoint
CREATE TABLE `recurring_month` (
	`recurring_id` text NOT NULL,
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`due_on` text NOT NULL,
	`transaction_id` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	PRIMARY KEY(`recurring_id`, `month`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recurring_id`,`user_id`) REFERENCES `recurring`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `recurring_month_transaction_unique` ON `recurring_month` (`transaction_id`);--> statement-breakpoint
CREATE INDEX `recurring_month_user_idx` ON `recurring_month` (`user_id`);