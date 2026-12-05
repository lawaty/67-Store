-- AlterTable
ALTER TABLE `Order` ADD COLUMN `otherMinor` INTEGER NULL,
    ADD COLUMN `profitShareMinor` INTEGER NULL,
    ADD COLUMN `reserveShareMinor` INTEGER NULL,
    ADD COLUMN `sellPriceLevelKey` VARCHAR(191) NULL;
