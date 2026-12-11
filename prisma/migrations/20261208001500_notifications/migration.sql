-- CreateTable
CREATE TABLE `Notification` (
    `id` VARCHAR(191) NOT NULL,
    `recipientClientId` VARCHAR(191) NOT NULL,
    `type` ENUM('NEW_FOLLOWER', 'COMMENT', 'REPLY', 'COURSE_ENQUIRY', 'ENQUIRY_ANSWERED') NOT NULL,
    `actorClientId` VARCHAR(191) NULL,
    `targetType` ENUM('POST', 'COMMENT', 'PROFILE', 'COURSE', 'ENQUIRY') NULL,
    `targetId` VARCHAR(191) NULL,
    `readAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Notification_recipientClientId_createdAt_idx`(`recipientClientId`, `createdAt`),
    INDEX `Notification_recipientClientId_readAt_idx`(`recipientClientId`, `readAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_recipientClientId_fkey` FOREIGN KEY (`recipientClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_actorClientId_fkey` FOREIGN KEY (`actorClientId`) REFERENCES `Client`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
