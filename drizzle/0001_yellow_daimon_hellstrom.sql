CREATE TABLE `renault_challenges` (
	`owner` text PRIMARY KEY NOT NULL,
	`id` text NOT NULL,
	`sealed` text NOT NULL,
	`expires` text NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `renault_connections` (
	`owner` text PRIMARY KEY NOT NULL,
	`sealed` text NOT NULL,
	`updated` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `renault_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`until` integer NOT NULL,
	`count` integer NOT NULL
);
