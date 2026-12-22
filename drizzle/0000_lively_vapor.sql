CREATE TABLE `access` (
	`company` text NOT NULL,
	`id` text PRIMARY KEY NOT NULL,
	`user` text,
	`label` text NOT NULL,
	`allowed` text NOT NULL,
	`token` text,
	`expires` integer NOT NULL,
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `access_token_unique` ON `access` (`token`);--> statement-breakpoint
CREATE UNIQUE INDEX `membership` ON `access` (`user`,`company`);--> statement-breakpoint
CREATE TABLE `companies` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`config` text NOT NULL,
	`revision` integer NOT NULL,
	`created` integer NOT NULL,
	`demo_for` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `companies_demo_for_unique` ON `companies` (`demo_for`);--> statement-breakpoint
CREATE INDEX `owned` ON `companies` (`owner`);--> statement-breakpoint
CREATE TABLE `entries` (
	`company` text NOT NULL,
	`id` text NOT NULL,
	`kind` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`company`, `id`),
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `module_records` ON `entries` (`company`,`kind`);--> statement-breakpoint
CREATE TABLE `operations` (
	`company` text NOT NULL,
	`revision` integer NOT NULL,
	`request` text NOT NULL,
	`author` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`company`, `revision`),
	FOREIGN KEY (`company`) REFERENCES `companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `once` ON `operations` (`company`,`request`);