CREATE TABLE `ai_review_audit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`grantId` int NOT NULL,
	`actorUserId` int,
	`procedure` varchar(128) NOT NULL,
	`dataClass` enum('synthetic','sanitized') NOT NULL DEFAULT 'synthetic',
	`outcome` enum('allowed','denied','expired','revoked') NOT NULL,
	`redacted` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_review_audit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ai_review_grants` (
	`id` int AUTO_INCREMENT NOT NULL,
	`grantId` varchar(64) NOT NULL,
	`subjectUserId` int,
	`issuedBy` int NOT NULL,
	`reason` text NOT NULL,
	`dataClass` enum('synthetic','sanitized') NOT NULL DEFAULT 'synthetic',
	`scopesJson` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp NOT NULL,
	`revokedAt` timestamp,
	`revokedBy` int,
	`lastUsedAt` timestamp,
	`useCount` int NOT NULL DEFAULT 0,
	CONSTRAINT `ai_review_grants_id` PRIMARY KEY(`id`),
	CONSTRAINT `ai_review_grants_grantId_unique` UNIQUE(`grantId`)
);
--> statement-breakpoint
ALTER TABLE `ai_review_audit` ADD CONSTRAINT `ai_review_audit_grantId_ai_review_grants_id_fk` FOREIGN KEY (`grantId`) REFERENCES `ai_review_grants`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_review_audit` ADD CONSTRAINT `ai_review_audit_actorUserId_users_id_fk` FOREIGN KEY (`actorUserId`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_review_grants` ADD CONSTRAINT `ai_review_grants_subjectUserId_users_id_fk` FOREIGN KEY (`subjectUserId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_review_grants` ADD CONSTRAINT `ai_review_grants_issuedBy_users_id_fk` FOREIGN KEY (`issuedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ai_review_grants` ADD CONSTRAINT `ai_review_grants_revokedBy_users_id_fk` FOREIGN KEY (`revokedBy`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_ai_review_audit_grant` ON `ai_review_audit` (`grantId`);--> statement-breakpoint
CREATE INDEX `idx_ai_review_subject` ON `ai_review_grants` (`subjectUserId`);--> statement-breakpoint
CREATE INDEX `idx_ai_review_expiry` ON `ai_review_grants` (`expiresAt`);