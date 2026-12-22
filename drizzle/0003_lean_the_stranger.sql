CREATE TABLE `leads` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`business` text NOT NULL,
	`sector` text NOT NULL,
	`phone` text NOT NULL,
	`details` text NOT NULL,
	`state` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `leads_by_date` ON `leads` (`created`);--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`account` text PRIMARY KEY NOT NULL,
	`company` text NOT NULL,
	`amount` integer NOT NULL,
	`state` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`account`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subscriptions_company_unique` ON `subscriptions` (`company`);