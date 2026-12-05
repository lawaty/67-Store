-- AlterTable
ALTER TABLE `ProductSellPrice`
    ADD COLUMN `reservePercent` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `profitPercent` INTEGER NOT NULL DEFAULT 0;

-- Backfill percentages from the legacy amounts (rounded to the nearest 0.01%).
UPDATE `ProductSellPrice`
SET
    `reservePercent` = CASE WHEN `costValue` > 0 THEN FLOOR((`reserveValue` * 10000) / `costValue` + 0.5) ELSE 0 END,
    `profitPercent` = CASE WHEN `costValue` > 0 THEN FLOOR((`profitValue` * 10000) / `costValue` + 0.5) ELSE 0 END;

-- AlterTable
ALTER TABLE `ProductSellPrice`
    DROP COLUMN `costValue`,
    DROP COLUMN `reserveValue`,
    DROP COLUMN `profitValue`,
    DROP COLUMN `priceValue`;
