DROP INDEX `category_user_kind_name_key_unique`;--> statement-breakpoint
ALTER TABLE `category` ADD `parent_id` text REFERENCES category(id);--> statement-breakpoint
CREATE UNIQUE INDEX `category_main_name_key_unique` ON `category` (`user_id`,`kind`,`name_key`) WHERE "category"."parent_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `category_parent_name_key_unique` ON `category` (`parent_id`,`name_key`);