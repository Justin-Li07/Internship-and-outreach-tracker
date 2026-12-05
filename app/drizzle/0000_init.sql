CREATE TABLE `outreach` (
	`contact_id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`status` text DEFAULT 'not_contacted' NOT NULL,
	`contacted_on` text,
	`replied_on` text,
	`next_follow_up` text,
	`notes` text DEFAULT '' NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE INDEX `outreach_company_idx` ON `outreach` (`company_id`);--> statement-breakpoint
CREATE INDEX `outreach_follow_up_idx` ON `outreach` (`next_follow_up`);--> statement-breakpoint
CREATE TABLE `outreach_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`contact_id` text NOT NULL,
	`company_id` text NOT NULL,
	`kind` text NOT NULL,
	`from_status` text,
	`to_status` text,
	`body` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `events_company_idx` ON `outreach_events` (`company_id`);--> statement-breakpoint
CREATE INDEX `events_contact_idx` ON `outreach_events` (`contact_id`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
