-- Replace the retired gateway providers with the platform's own checkout adapter.
ALTER TABLE `Payment` MODIFY `provider` ENUM('CUSTOM', 'COINS') NOT NULL;
ALTER TABLE `WalletFunding` MODIFY `provider` ENUM('CUSTOM', 'COINS') NOT NULL;
