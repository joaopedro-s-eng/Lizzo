CREATE TABLE `oauth_requests` (
	`digest` text PRIMARY KEY NOT NULL,
	`binding` text NOT NULL,
	`destination` text NOT NULL,
	`link_session` text,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `oauth_expiry` ON `oauth_requests` (`expires`);--> statement-breakpoint
ALTER TABLE `accounts` ADD `google_identity` text;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_google_identity_unique` ON `accounts` (`google_identity`);