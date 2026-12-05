-- AlterTable
ALTER TABLE `PromoRedemption` MODIFY `orderId` VARCHAR(191) NULL;
ALTER TABLE `PromoRedemption` ADD COLUMN `checkoutId` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `PromoRedemption_checkoutId_key` ON `PromoRedemption`(`checkoutId`);

-- AddForeignKey
ALTER TABLE `PromoRedemption` ADD CONSTRAINT `PromoRedemption_checkoutId_fkey` FOREIGN KEY (`checkoutId`) REFERENCES `Checkout`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
