CREATE TABLE `editorial_article` (
	`slug` text PRIMARY KEY NOT NULL,
	`draft_json` text NOT NULL,
	`live_json` text,
	`visibility` text DEFAULT 'inherit' NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	CONSTRAINT "visibility_state" CHECK("editorial_article"."visibility" IN ('inherit', 'published', 'withdrawn'))
);
--> statement-breakpoint
CREATE TABLE `newsletter_member` (
	`email` text COLLATE NOCASE PRIMARY KEY NOT NULL,
	`token` text NOT NULL,
	`consent_version` text NOT NULL,
	`joined_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `newsletter_member_token_unique` ON `newsletter_member` (`token`);--> statement-breakpoint
CREATE TABLE `scout_setting` (
	`name` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
