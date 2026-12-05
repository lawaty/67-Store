-- Add the selected built-in avatar id for a client account.
ALTER TABLE `ClientAccount` ADD COLUMN `avatar` VARCHAR(191) NULL;
