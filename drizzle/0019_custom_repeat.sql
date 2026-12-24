PRAGMA foreign_keys=OFF;--> statement-breakpoint
-- Hand-added: a copy of every confirmed and skipped month. The migrator turns foreign keys off, so
-- dropping the old table leaves them alone; should they be on, the drop would delete them all.
CREATE TABLE `__recurring_month_copy` AS SELECT * FROM `recurring_month`;--> statement-breakpoint
CREATE TABLE `__new_recurring` (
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
	CONSTRAINT "recurring_amount_positive" CHECK("__new_recurring"."amount_minor" > 0),
	CONSTRAINT "recurring_every" CHECK("__new_recurring"."every_months" between 1 and 120),
	CONSTRAINT "recurring_shape" CHECK(("__new_recurring"."kind" = 'transfer' and "__new_recurring"."to_account_id" is not null and "__new_recurring"."to_amount_minor" > 0 and "__new_recurring"."category_id" is null and "__new_recurring"."to_account_id" <> "__new_recurring"."account_id")
        or ("__new_recurring"."kind" <> 'transfer' and "__new_recurring"."to_account_id" is null and "__new_recurring"."to_amount_minor" is null and "__new_recurring"."category_id" is not null and "__new_recurring"."category_kind" = "__new_recurring"."kind"))
);
--> statement-breakpoint
INSERT INTO `__new_recurring`("id", "user_id", "name", "kind", "account_id", "amount_minor", "category_id", "category_kind", "to_account_id", "to_amount_minor", "every_months", "starts_on", "ended", "created_at", "updated_at") SELECT "id", "user_id", "name", "kind", "account_id", "amount_minor", "category_id", "category_kind", "to_account_id", "to_amount_minor", "every_months", "starts_on", "ended", "created_at", "updated_at" FROM `recurring`;--> statement-breakpoint
DROP TABLE `recurring`;--> statement-breakpoint
ALTER TABLE `__new_recurring` RENAME TO `recurring`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `recurring_user_idx` ON `recurring` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `recurring_id_user_unique` ON `recurring` (`id`,`user_id`);--> statement-breakpoint
-- Hand-added: puts back the months the drop deleted, if any.
INSERT INTO `recurring_month`("recurring_id", "user_id", "month", "due_on", "transaction_id", "created_at", "updated_at") SELECT "recurring_id", "user_id", "month", "due_on", "transaction_id", "created_at", "updated_at" FROM `__recurring_month_copy` AS `copy` WHERE NOT EXISTS (SELECT 1 FROM `recurring_month` AS `kept` WHERE `kept`.`recurring_id` = `copy`.`recurring_id` AND `kept`.`month` = `copy`.`month`);--> statement-breakpoint
DROP TABLE `__recurring_month_copy`;
