CREATE TABLE `geocoding_cache` (
	`id` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `geocoding_limits` (
	`id` text PRIMARY KEY NOT NULL,
	`until` integer NOT NULL
);
