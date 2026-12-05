-- CreateTable
CREATE TABLE `ProductSellPrice` (
    `id` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `levelKey` VARCHAR(191) NOT NULL,
    `costMinor` INTEGER NOT NULL,
    `reserveMinor` INTEGER NOT NULL,
    `profitMinor` INTEGER NOT NULL,
    `priceMinor` INTEGER NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `confirmedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProductSellPrice_productId_levelKey_key`(`productId`, `levelKey`),
    INDEX `ProductSellPrice_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ProductSellPrice` ADD CONSTRAINT `ProductSellPrice_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
