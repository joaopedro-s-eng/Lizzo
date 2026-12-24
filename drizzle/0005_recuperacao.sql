ALTER TABLE `accounts` ADD `reset_digest` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `reset_expires` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_reset_digest_unique` ON `accounts` (`reset_digest`);--> statement-breakpoint
-- Encerra a fila antiga sem aplicar nomes ou funções propostos.
UPDATE accounts SET profile_ticket=NULL, proposed_name=NULL, proposed_role=NULL,
  profile_expires=NULL, profile_state='cancelled', profile_actor=NULL,
  profile_updated=unixepoch()*1000
WHERE profile_ticket IS NOT NULL OR profile_state='pending';
