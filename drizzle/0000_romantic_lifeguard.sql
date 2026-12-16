CREATE TABLE `admin_accounts` (
	`role` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`email` text NOT NULL,
	`created` integer NOT NULL,
	`seen` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_accounts_uid_unique` ON `admin_accounts` (`uid`);--> statement-breakpoint
CREATE TABLE `applications` (
	`id` text PRIMARY KEY NOT NULL,
	`member` text NOT NULL,
	`city` text NOT NULL,
	`proposal` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`member`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `application_member` ON `applications` (`member`,`created`);--> statement-breakpoint
CREATE TABLE `audit` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`operation` text NOT NULL,
	`actor` text NOT NULL,
	`role` text NOT NULL,
	`member` text NOT NULL,
	`version` integer NOT NULL,
	`action` text NOT NULL,
	`description` text NOT NULL,
	`amount` integer NOT NULL,
	`ref` text NOT NULL,
	`at` integer NOT NULL,
	`notify` integer NOT NULL,
	FOREIGN KEY (`member`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `audit_operation_unique` ON `audit` (`operation`);--> statement-breakpoint
CREATE UNIQUE INDEX `audit_revision` ON `audit` (`member`,`version`);--> statement-breakpoint
CREATE INDEX `notify_order` ON `audit` (`notify`,`seq`);--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`created` integer NOT NULL,
	`login` integer NOT NULL,
	`version` integer NOT NULL,
	`portfolio` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `members_uid_unique` ON `members` (`uid`);--> statement-breakpoint
CREATE TABLE `movements` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member` text NOT NULL,
	`operation` text NOT NULL,
	`label` text NOT NULL,
	`amount` integer NOT NULL,
	`at` integer NOT NULL,
	FOREIGN KEY (`member`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`operation`) REFERENCES `audit`(`operation`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `movement_member` ON `movements` (`member`,`id`);--> statement-breakpoint
CREATE TABLE `push_devices` (
	`endpoint` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `requests` (
	`id` text PRIMARY KEY NOT NULL,
	`member` text NOT NULL,
	`kind` text NOT NULL,
	`amount` integer NOT NULL,
	`channel` text NOT NULL,
	`note` text NOT NULL,
	`receipt` text,
	`status` text NOT NULL,
	`created` integer NOT NULL,
	`reviewed` integer,
	`reason` text,
	FOREIGN KEY (`member`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `queue` ON `requests` (`status`,`created`);--> statement-breakpoint
CREATE INDEX `by_member` ON `requests` (`member`,`created`);