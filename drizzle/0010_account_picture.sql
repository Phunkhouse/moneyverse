CREATE TABLE `account_picture` (
	`account_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`data` blob NOT NULL,
	`hash` text NOT NULL,
	`website` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`,`user_id`) REFERENCES `money_account`(`id`,`user_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_picture_user_idx` ON `account_picture` (`user_id`);