-- AlterTable
ALTER TABLE `Payment` MODIFY `orderId` VARCHAR(191) NULL;
ALTER TABLE `Payment` ADD COLUMN `checkoutId` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `Payment_checkoutId_key` ON `Payment`(`checkoutId`);

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_checkoutId_fkey` FOREIGN KEY (`checkoutId`) REFERENCES `Checkout`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
