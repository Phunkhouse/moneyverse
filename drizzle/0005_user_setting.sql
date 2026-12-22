CREATE TABLE `user_setting` (
	`user_id` text PRIMARY KEY NOT NULL,
	`month_start` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "user_setting_month_start" CHECK("user_setting"."month_start" between 1 and 28 or "user_setting"."month_start" = 31)
);
