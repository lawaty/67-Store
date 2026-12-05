-- CreateTable
CREATE TABLE `ReserveMovement` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(16) NOT NULL,
    `usdtMinor` INTEGER NOT NULL,
    `requestedUsdtMinor` INTEGER NULL,
    `egpMinor` INTEGER NULL,
    `guardBps` INTEGER NULL,
    `marketEgpPerUsdtMinor` INTEGER NULL,
    `wacEgpPerUsdtMinor` INTEGER NULL,
    `orderId` VARCHAR(191) NULL,
    `actor` VARCHAR(64) NULL,
    `note` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ReserveMovement_orderId_key`(`orderId`),
    INDEX `ReserveMovement_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `pricingTrace` JSON NULL;
ALTER TABLE `Order` ADD COLUMN `guardSurchargeMinor` INTEGER NULL;
