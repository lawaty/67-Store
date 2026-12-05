ALTER TABLE `Product` CHANGE COLUMN `amountMicro` `amountMilli` INTEGER NULL;
UPDATE `Product` SET `amountMilli` = `amountMilli` DIV 1000 WHERE `amountMilli` IS NOT NULL;

ALTER TABLE `ProductCostHistory` CHANGE COLUMN `amountMicro` `amountMilli` INTEGER NULL;
UPDATE `ProductCostHistory` SET `amountMilli` = `amountMilli` DIV 1000 WHERE `amountMilli` IS NOT NULL;
