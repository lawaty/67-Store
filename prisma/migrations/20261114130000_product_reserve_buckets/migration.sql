-- AlterTable
ALTER TABLE `Order` ADD COLUMN `reserveOverflowValue` INTEGER NULL;

-- CreateTable
CREATE TABLE `ProductReserveBucket` (
    `productId` VARCHAR(191) NOT NULL,
    `ceilingValue` INTEGER NULL,
    `currency` VARCHAR(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`productId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductReserveMovement` (
    `id` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `kind` VARCHAR(16) NOT NULL,
    `value` INTEGER NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `note` VARCHAR(255) NULL,
    `actor` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ProductReserveMovement_orderId_kind_key`(`orderId`, `kind`),
    INDEX `ProductReserveMovement_productId_createdAt_idx`(`productId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ProductReserveBucket` ADD CONSTRAINT `ProductReserveBucket_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductReserveMovement` ADD CONSTRAINT `ProductReserveMovement_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `ProductReserveBucket`(`productId`) ON DELETE CASCADE ON UPDATE CASCADE;
