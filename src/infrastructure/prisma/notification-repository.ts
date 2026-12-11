/**
 * Prisma adapter for `NotificationRepository`: persists and reads in-app
 * notifications, enforcing recipient scoping on read mutations.
 */
import type { PrismaClient } from "@prisma/client"
import type {
  NewNotification,
  NotificationRecord,
  NotificationRepository,
} from "@/notifications"

function toNotificationRecord(row: {
  id: string
  recipientClientId: string
  type: NotificationRecord["type"]
  actorClientId: string | null
  targetType: NotificationRecord["targetType"]
  targetId: string | null
  readAt: Date | null
  createdAt: Date
}): NotificationRecord {
  return {
    id: row.id,
    recipientClientId: row.recipientClientId,
    type: row.type,
    actorClientId: row.actorClientId,
    targetType: row.targetType,
    targetId: row.targetId,
    readAt: row.readAt,
    createdAt: row.createdAt,
  }
}

export function createPrismaNotificationRepository(
  db: PrismaClient,
): NotificationRepository {
  return {
    async create(input: NewNotification) {
      const row = await db.notification.create({
        data: {
          recipientClientId: input.recipientClientId,
          type: input.type,
          actorClientId: input.actorClientId ?? null,
          targetType: input.targetType ?? null,
          targetId: input.targetId ?? null,
        },
      })
      return toNotificationRecord(row)
    },

    async listForRecipient(clientId, options) {
      const rows = await db.notification.findMany({
        where: { recipientClientId: clientId },
        orderBy: { createdAt: "desc" },
        ...(options?.limit !== undefined ? { take: options.limit } : {}),
      })
      return rows.map(toNotificationRecord)
    },

    async unreadCount(clientId) {
      return db.notification.count({
        where: { recipientClientId: clientId, readAt: null },
      })
    },

    async markRead(id, clientId) {
      await db.notification.updateMany({
        where: { id, recipientClientId: clientId, readAt: null },
        data: { readAt: new Date() },
      })
      const row = await db.notification.findUnique({ where: { id } })
      if (row === null || row.recipientClientId !== clientId) {
        return null
      }
      return toNotificationRecord(row)
    },

    async markAllRead(clientId) {
      const result = await db.notification.updateMany({
        where: { recipientClientId: clientId, readAt: null },
        data: { readAt: new Date() },
      })
      return result.count
    },
  }
}
