-- CreateTable
CREATE TABLE `TrackingSeries` (
    `key` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(32) NOT NULL,
    `windowSeconds` INTEGER NOT NULL,
    `retentionSeconds` INTEGER NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TrackingWindow` (
    `id` VARCHAR(191) NOT NULL,
    `seriesKey` VARCHAR(191) NOT NULL,
    `subjectKey` VARCHAR(191) NOT NULL DEFAULT '',
    `windowStart` DATETIME(3) NOT NULL,
    `windowSeconds` INTEGER NOT NULL,
    `minMilli` INTEGER NOT NULL,
    `maxMilli` INTEGER NOT NULL,
    `avgMilli` INTEGER NOT NULL,
    `currentMilli` INTEGER NOT NULL,
    `sampleCount` INTEGER NOT NULL DEFAULT 0,
    `sampleWeight` INTEGER NOT NULL DEFAULT 0,
    `metadata` JSON NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `TrackingWindow_series_subject_window_key`(`seriesKey`, `subjectKey`, `windowStart`, `windowSeconds`),
    INDEX `TrackingWindow_seriesKey_subjectKey_windowStart_idx`(`seriesKey`, `subjectKey`, `windowStart`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TrackingWindow` ADD CONSTRAINT `TrackingWindow_seriesKey_fkey` FOREIGN KEY (`seriesKey`) REFERENCES `TrackingSeries`(`key`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed
INSERT INTO `TrackingSeries` (`key`, `kind`, `windowSeconds`, `retentionSeconds`, `enabled`, `updatedAt`)
VALUES
  ('p2p:usdt', 'market', 3600, 7776000, true, CURRENT_TIMESTAMP(3)),
  ('product-cost', 'product', 21600, 7776000, true, CURRENT_TIMESTAMP(3));
