-- Allow system-generated moderation actions (no human actor).
ALTER TABLE `ModerationAction` DROP FOREIGN KEY `ModerationAction_actorClientId_fkey`;

ALTER TABLE `ModerationAction` MODIFY `actorClientId` VARCHAR(191) NULL;

ALTER TABLE `ModerationAction`
  ADD CONSTRAINT `ModerationAction_actorClientId_fkey`
  FOREIGN KEY (`actorClientId`) REFERENCES `Client`(`id`)
  ON DELETE SET NULL
  ON UPDATE CASCADE;
