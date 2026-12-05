-- Rename basis-point language to percent. The stored integers already mean
-- hundredths of a percent, so only names change; the per-mille pass-through
-- factor is the one value that must be rescaled (x10) to hundredths of a percent.

ALTER TABLE `PromoCode` RENAME COLUMN `basisPoints` TO `percent`;
ALTER TABLE `Order` RENAME COLUMN `markupBasisPoints` TO `markupPercent`;
ALTER TABLE `ReserveMovement` RENAME COLUMN `guardBps` TO `guardPercent`;

-- Settings keys: bps -> percent.
UPDATE `Setting` SET `key` = REPLACE(`key`, '-bps', '-percent') WHERE `key` LIKE '%-bps%';
UPDATE `Setting` SET `key` = REPLACE(`key`, '_bps', '_percent') WHERE `key` LIKE '%_bps%';

-- The guard pass-through factor was stored per-mille (250 = 25%); percent
-- hundredths represent the same rate as 2500.
UPDATE `Setting`
  SET `key` = 'guard:pass-through-percent',
      `value` = CAST(CAST(`value` AS UNSIGNED) * 10 AS CHAR)
  WHERE `key` = 'guard:pass-through-per-mille';

-- JSON payload keys stored in settings.
UPDATE `Setting` SET `value` = REPLACE(`value`, '"basisPoints"', '"percent"') WHERE `value` LIKE '%"basisPoints"%';
UPDATE `Setting`
  SET `value` = REPLACE(REPLACE(`value`, '"markupMultiplierBps"', '"markupMultiplierPercent"'), '"markupAdjustmentBps"', '"markupAdjustmentPercent"')
  WHERE `key` LIKE 'product:pricing:%';

-- Pricing traces snapshotted on orders.
UPDATE `Order`
  SET `pricingTrace` = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
      `pricingTrace`,
      '"guardBps"', '"guardPercent"'),
      '"resolvedBps"', '"resolvedPercent"'),
      '"markupMultiplierBps"', '"markupMultiplierPercent"'),
      '"markupAdjustmentBps"', '"markupAdjustmentPercent"'),
      '"effectiveBps"', '"effectivePercent"'),
      '"maxEffectiveBps"', '"maxEffectivePercent"'),
      '"unit":"bps"', '"unit":"percent"'),
      '"unit":"per_mille"', '"unit":"percent"')
  WHERE `pricingTrace` IS NOT NULL;
