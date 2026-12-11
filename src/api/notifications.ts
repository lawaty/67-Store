/**
 * Serves the authenticated notifications HTTP surface: list, unread count,
 * and read/mark-all-read mutations. Maps domain records to DTOs without
 * exposing internal recipient identifiers.
 */
import type {
  NotificationRecord,
  NotificationRepository,
  NotificationStreamRegistry,
} from "@/notifications"

export type { NotificationRecord }

export type NotificationDto = {
  readonly id: string
  readonly type: NotificationRecord["type"]
  readonly actorClientId: string | null
  readonly targetType: NotificationRecord["targetType"]
  readonly targetId: string | null
  readonly readAt: string | null
  readonly createdAt: string
}

export function toNotificationDto(record: NotificationRecord): NotificationDto {
  return {
    id: record.id,
    type: record.type,
    actorClientId: record.actorClientId,
    targetType: record.targetType,
    targetId: record.targetId,
    readAt: record.readAt ? record.readAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  }
}

function toDto(record: NotificationRecord): NotificationDto {
  return toNotificationDto(record)
}

export function createNotificationsApi({
  repo,
  streams,
}: {
  repo: NotificationRepository
  streams?: NotificationStreamRegistry
}) {
  return {
    async list(clientId: string, limit?: number): Promise<NotificationDto[]> {
      const rows = await repo.listForRecipient(clientId, limit === undefined ? undefined : { limit })
      return rows.map(toDto)
    },

    async unreadCount(clientId: string): Promise<number> {
      return repo.unreadCount(clientId)
    },

    async markRead(id: string, clientId: string): Promise<NotificationDto | null> {
      const row = await repo.markRead(id, clientId)
      if (row === null) return null
      return toDto(row)
    },

    async markAllRead(clientId: string): Promise<number> {
      return repo.markAllRead(clientId)
    },

    subscribe(clientId: string, handler: (notification: NotificationRecord) => void): () => void {
      if (!streams) {
        throw new Error("notification streams are not configured")
      }
      return streams.subscribe(clientId, handler)
    },
  }
}
