CREATE TABLE `user` (`id` VARCHAR(36) NOT NULL PRIMARY KEY, `name` VARCHAR(255) NOT NULL, `email` VARCHAR(255) NOT NULL UNIQUE, `emailVerified` BOOLEAN NOT NULL, `image` TEXT, `createdAt` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `role` TEXT, `banned` BOOLEAN, `banReason` TEXT, `banExpires` TIMESTAMP(3) NULL);

CREATE TABLE `session` (`id` VARCHAR(36) NOT NULL PRIMARY KEY, `expiresAt` TIMESTAMP(3) NOT NULL, `token` VARCHAR(255) NOT NULL UNIQUE, `createdAt` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` TIMESTAMP(3) NOT NULL, `ipAddress` TEXT, `userAgent` TEXT, `userId` VARCHAR(36) NOT NULL, `impersonatedBy` TEXT, FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE);

CREATE TABLE `account` (`id` VARCHAR(36) NOT NULL PRIMARY KEY, `accountId` TEXT NOT NULL, `providerId` TEXT NOT NULL, `userId` VARCHAR(36) NOT NULL, `accessToken` TEXT, `refreshToken` TEXT, `idToken` TEXT, `accessTokenExpiresAt` TIMESTAMP(3) NULL, `refreshTokenExpiresAt` TIMESTAMP(3) NULL, `scope` TEXT, `password` TEXT, `createdAt` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` TIMESTAMP(3) NOT NULL, FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE);

CREATE TABLE `verification` (`id` VARCHAR(36) NOT NULL PRIMARY KEY, `identifier` VARCHAR(255) NOT NULL, `value` TEXT NOT NULL, `expiresAt` TIMESTAMP(3) NOT NULL, `createdAt` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3));

CREATE INDEX `session_userId_idx` ON `session` (`userId`);

CREATE INDEX `account_userId_idx` ON `account` (`userId`);

CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);
