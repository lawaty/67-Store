-- CreateTable
CREATE TABLE `Follow` (
    `id` VARCHAR(191) NOT NULL,
    `followerClientId` VARCHAR(191) NOT NULL,
    `followeeClientId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Follow_followeeClientId_idx`(`followeeClientId`),
    UNIQUE INDEX `Follow_followerClientId_followeeClientId_key`(`followerClientId`, `followeeClientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Block` (
    `id` VARCHAR(191) NOT NULL,
    `blockerClientId` VARCHAR(191) NOT NULL,
    `blockedClientId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Block_blockedClientId_idx`(`blockedClientId`),
    UNIQUE INDEX `Block_blockerClientId_blockedClientId_key`(`blockerClientId`, `blockedClientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Mute` (
    `id` VARCHAR(191) NOT NULL,
    `muterClientId` VARCHAR(191) NOT NULL,
    `mutedClientId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Mute_mutedClientId_idx`(`mutedClientId`),
    UNIQUE INDEX `Mute_muterClientId_mutedClientId_key`(`muterClientId`, `mutedClientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Follow` ADD CONSTRAINT `Follow_followerClientId_fkey` FOREIGN KEY (`followerClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Follow` ADD CONSTRAINT `Follow_followeeClientId_fkey` FOREIGN KEY (`followeeClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Block` ADD CONSTRAINT `Block_blockerClientId_fkey` FOREIGN KEY (`blockerClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Block` ADD CONSTRAINT `Block_blockedClientId_fkey` FOREIGN KEY (`blockedClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Mute` ADD CONSTRAINT `Mute_muterClientId_fkey` FOREIGN KEY (`muterClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Mute` ADD CONSTRAINT `Mute_mutedClientId_fkey` FOREIGN KEY (`mutedClientId`) REFERENCES `Client`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
