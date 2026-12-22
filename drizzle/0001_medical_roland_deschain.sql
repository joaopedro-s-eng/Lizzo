CREATE TABLE `acceptance` (
	`company` text NOT NULL,
	`check_id` text NOT NULL,
	`result` text NOT NULL,
	`note` text NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`company`, `check_id`),
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `stage_admin` (
	`slot` integer PRIMARY KEY NOT NULL,
	`user` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `operations` ADD `action` text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE `operations` ADD `module` text;