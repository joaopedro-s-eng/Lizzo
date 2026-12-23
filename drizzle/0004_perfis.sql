ALTER TABLE `accounts` ADD `representation` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `accounts` ADD `profile_ticket` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `proposed_name` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `proposed_role` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `profile_expires` integer;--> statement-breakpoint
ALTER TABLE `accounts` ADD `profile_state` text;--> statement-breakpoint
ALTER TABLE `accounts` ADD `profile_updated` integer;--> statement-breakpoint
ALTER TABLE `accounts` ADD `profile_actor` text;--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_profile_ticket_unique` ON `accounts` (`profile_ticket`);--> statement-breakpoint
-- Isola a amostra automática antiga sem apagar o conteúdo ou entradas de auditoria.
-- Vínculos com assinatura ou membros exigem revisão individual.
UPDATE companies SET owner='archived-demo', demo_for=NULL
WHERE demo_for=owner AND demo_for=(SELECT "user" FROM stage_admin WHERE slot=1)
  AND NOT EXISTS (SELECT 1 FROM subscriptions s WHERE s.company=companies.id)
  AND NOT EXISTS (SELECT 1 FROM access a WHERE a.company=companies.id);
