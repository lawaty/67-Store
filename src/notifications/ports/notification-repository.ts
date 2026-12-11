import type { NotificationTargetType, NotificationType } from "../domain/notification"

export type NotificationRecord = {
  id: string
  recipientClientId: string
  type: NotificationType
  actorClientId: string | null
  targetType: NotificationTargetType | null
  targetId: string | null
  readAt: Date | null
  createdAt: Date
}

export type NewNotification = {
  recipientClientId: string
  type: NotificationType
  actorClientId?: string | null
  targetType?: NotificationTargetType | null
  targetId?: string | null
}

export interface NotificationRepository {
  create(input: NewNotification): Promise<NotificationRecord>
  listForRecipient(
    clientId: string,
    options?: { limit?: number },
  ): Promise<NotificationRecord[]>
  unreadCount(clientId: string): Promise<number>
  markRead(id: string, clientId: string): Promise<NotificationRecord | null>
  markAllRead(clientId: string): Promise<number>
}
