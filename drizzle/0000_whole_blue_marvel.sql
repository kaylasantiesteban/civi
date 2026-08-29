CREATE TABLE `reliability_sweeps` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`scenario` text NOT NULL,
	`services_json` text NOT NULL,
	`summary` text NOT NULL,
	`fallback_served` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_reliability_sweeps_created_at` ON `reliability_sweeps` (`created_at`);