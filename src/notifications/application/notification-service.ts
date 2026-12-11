import { assertNotSelfNotification } from "../domain/notification"
import type {
  NewNotification,
  NotificationRecord,
  NotificationRepository,
} from "../ports/notification-repository"

export type NotificationServiceDeps = {
  repo: NotificationRepository
  blockedBetween?: (a: string, b: string) => Promise<boolean>
  publish?: (clientId: string, notification: NotificationRecord) => void
}

export type CreateNotificationInput = NewNotification

export async function createNotification(
  deps: NotificationServiceDeps,
  input: CreateNotificationInput,
): Promise<NotificationRecord | null> {
  const actorId = input.actorClientId ?? null
  assertNotSelfNotification(actorId, input.recipientClientId)

  if (actorId !== null && deps.blockedBetween) {
    const blocked = await deps.blockedBetween(actorId, input.recipientClientId)
    if (blocked) {
      return null
    }
  }

  const created = await deps.repo.create(input)
  deps.publish?.(created.recipientClientId, created)
  return created
}

export async function listNotifications(
  deps: { repo: NotificationRepository },
  clientId: string,
  options?: { limit?: number },
): Promise<NotificationRecord[]> {
  return deps.repo.listForRecipient(clientId, options)
}

export async function unreadCount(
  deps: { repo: NotificationRepository },
  clientId: string,
): Promise<number> {
  return deps.repo.unreadCount(clientId)
}

export async function markRead(
  deps: { repo: NotificationRepository },
  id: string,
  clientId: string,
): Promise<NotificationRecord | null> {
  return deps.repo.markRead(id, clientId)
}

export async function markAllRead(
  deps: { repo: NotificationRepository },
  clientId: string,
): Promise<number> {
  return deps.repo.markAllRead(clientId)
}
