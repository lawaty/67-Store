-- CreateTable
CREATE TABLE `Report` (
    `id` VARCHAR(191) NOT NULL,
    `reporterClientId` VARCHAR(191) NOT NULL,
    `targetType` ENUM('POST', 'COMMENT', 'PROFILE') NOT NULL,
    `targetId` VARCHAR(191) NOT NULL,
    `reason` ENUM('HARASSMENT', 'HATE', 'SPAM', 'SEXUAL', 'VIOLENCE', 'SELF_HARM', 'OTHER') NOT NULL,
    `note` TEXT NULL,
    `status` ENUM('OPEN', 'DISMISSED', 'ACTIONED') NOT NULL DEFAULT 'OPEN',
    `reviewedByClientId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,

    INDEX `Report_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `Report_targetType_targetId_idx`(`targetType`, `targetId`),
    UNIQUE INDEX `Report_reporterClientId_targetType_targetId_key`(`reporterClientId`, `targetType`, `targetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ModerationAction` (
    `id` VARCHAR(191) NOT NULL,
    `targetType` ENUM('POST', 'COMMENT', 'PROFILE') NOT NULL,
    `targetId` VARCHAR(191) NOT NULL,
    `action` ENUM('DISMISS', 'HIDE', 'REMOVE', 'RESTORE', 'SUSPEND', 'WARN') NOT NULL,
    `reason` TEXT NULL,
    `actorClientId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ModerationAction_targetType_targetId_idx`(`targetType`, `targetId`),
    INDEX `ModerationAction_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_reporterClientId_fkey` FOREIGN KEY (`reporterClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Report` ADD CONSTRAINT `Report_reviewedByClientId_fkey` FOREIGN KEY (`reviewedByClientId`) REFERENCES `Client`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ModerationAction` ADD CONSTRAINT `ModerationAction_actorClientId_fkey` FOREIGN KEY (`actorClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
