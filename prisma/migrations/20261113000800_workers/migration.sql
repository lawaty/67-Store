-- CreateTable
CREATE TABLE `Worker` (
    `key` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NOT NULL,
    `intervalSeconds` INTEGER NOT NULL,
    `enabled` BOOLEAN NOT NULL DEFAULT true,
    `config` JSON NULL,
    `lastRunAt` DATETIME(3) NULL,
    `lastStatus` VARCHAR(32) NULL,
    `lastDurationMs` INTEGER NULL,
    `lastError` TEXT NULL,
    `nextRunAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkerRun` (
    `id` VARCHAR(191) NOT NULL,
    `workerKey` VARCHAR(191) NOT NULL,
    `startedAt` DATETIME(3) NOT NULL,
    `finishedAt` DATETIME(3) NULL,
    `status` VARCHAR(32) NOT NULL,
    `durationMs` INTEGER NULL,
    `summary` JSON NULL,
    `error` TEXT NULL,

    INDEX `WorkerRun_workerKey_startedAt_idx`(`workerKey`, `startedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkerLog` (
    `id` VARCHAR(191) NOT NULL,
    `runId` VARCHAR(191) NOT NULL,
    `at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `level` VARCHAR(16) NOT NULL,
    `message` TEXT NOT NULL,
    `context` JSON NULL,

    INDEX `WorkerLog_runId_at_idx`(`runId`, `at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkerLease` (
    `key` VARCHAR(191) NOT NULL,
    `lockedUntil` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `WorkerRun` ADD CONSTRAINT `WorkerRun_workerKey_fkey` FOREIGN KEY (`workerKey`) REFERENCES `Worker`(`key`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkerLog` ADD CONSTRAINT `WorkerLog_runId_fkey` FOREIGN KEY (`runId`) REFERENCES `WorkerRun`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed
INSERT INTO `WorkerLease` (`key`, `lockedUntil`, `updatedAt`)
VALUES ('tick', NULL, CURRENT_TIMESTAMP(3));

INSERT INTO `Worker` (`key`, `label`, `intervalSeconds`, `enabled`, `config`, `lastRunAt`, `lastStatus`, `lastDurationMs`, `lastError`, `nextRunAt`, `updatedAt`)
VALUES
  ('poll', 'Poll orders', 60, true, NULL, NULL, NULL, NULL, NULL, NULL, CURRENT_TIMESTAMP(3)),
  ('sync', 'Catalogue sync', 3600, true, NULL, NULL, NULL, NULL, NULL, NULL, CURRENT_TIMESTAMP(3)),
  ('p2p', 'P2P rate', 60, true, NULL, NULL, NULL, NULL, NULL, NULL, CURRENT_TIMESTAMP(3)),
  ('expire-payments', 'Expire payments', 300, true, NULL, NULL, NULL, NULL, NULL, NULL, CURRENT_TIMESTAMP(3)),
  ('catalogue-sample', 'Catalogue cost sample', 900, true, NULL, NULL, NULL, NULL, NULL, NULL, CURRENT_TIMESTAMP(3));
