CREATE TABLE `notes` (
	`id` text PRIMARY KEY NOT NULL,
	`shape_key` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`fields` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`shape_key`) REFERENCES `shapes`(`key`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `shapes` (
	`key` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`fields` text NOT NULL,
	`built_in` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
