import type { NotificationRecord } from "../ports/notification-repository"

export type NotificationHandler = (notification: NotificationRecord) => void

export type NotificationStreamRegistry = {
  publish(clientId: string, notification: NotificationRecord): void
  subscribe(clientId: string, handler: NotificationHandler): () => void
}

export function createNotificationStreamRegistry(): NotificationStreamRegistry {
  const handlersByClient = new Map<string, Set<NotificationHandler>>()

  return {
    publish(clientId, notification) {
      const handlers = handlersByClient.get(clientId)
      if (!handlers || handlers.size === 0) return
      for (const handler of [...handlers]) {
        try {
          handler(notification)
        } catch {
          // A throwing handler must not prevent others from running.
        }
      }
    },

    subscribe(clientId, handler) {
      let handlers = handlersByClient.get(clientId)
      if (!handlers) {
        handlers = new Set<NotificationHandler>()
        handlersByClient.set(clientId, handlers)
      }
      handlers.add(handler)

      let active = true
      return () => {
        if (!active) return
        active = false
        const current = handlersByClient.get(clientId)
        if (!current) return
        current.delete(handler)
        if (current.size === 0) {
          handlersByClient.delete(clientId)
        }
      }
    },
  }
}

const NOTIFICATION_STREAMS_KEY = Symbol.for("moba-4fun.notification-streams")

function isNotificationStreamRegistry(value: unknown): value is NotificationStreamRegistry {
  if (typeof value !== "object" || value === null) return false
  const candidate = value as Partial<NotificationStreamRegistry>
  return typeof candidate.publish === "function" && typeof candidate.subscribe === "function"
}

export function notificationStreams(): NotificationStreamRegistry {
  const globalStore = globalThis as unknown as Record<symbol, unknown>
  const existing = globalStore[NOTIFICATION_STREAMS_KEY]
  if (isNotificationStreamRegistry(existing)) return existing

  const registry = createNotificationStreamRegistry()
  globalStore[NOTIFICATION_STREAMS_KEY] = registry
  return registry
}
