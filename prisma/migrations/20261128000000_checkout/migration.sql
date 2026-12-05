-- CreateTable
CREATE TABLE `Checkout` (
    `id` VARCHAR(191) NOT NULL,
    `token` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NOT NULL,
    `game` VARCHAR(191) NOT NULL,
    `currency` VARCHAR(3) NOT NULL,
    `totalValue` INTEGER NOT NULL,
    `status` ENUM('AWAITING_PAYMENT', 'PAID') NOT NULL DEFAULT 'AWAITING_PAYMENT',
    `expiresAt` DATETIME(3) NULL,
    `termsVersion` VARCHAR(191) NULL,
    `termsAcceptedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Checkout_token_key`(`token`),
    INDEX `Checkout_clientId_createdAt_idx`(`clientId`, `createdAt`),
    INDEX `Checkout_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable
ALTER TABLE `Order` ADD COLUMN `checkoutId` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `Order_checkoutId_idx` ON `Order`(`checkoutId`);

-- AddForeignKey
ALTER TABLE `Checkout` ADD CONSTRAINT `Checkout_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `ClientAccount`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_checkoutId_fkey` FOREIGN KEY (`checkoutId`) REFERENCES `Checkout`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
