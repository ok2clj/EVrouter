CREATE TABLE `charging_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `charging_credentials` (
	`owner` text PRIMARY KEY NOT NULL,
	`sealed` text NOT NULL
);
