/**
 * Notifications bounded context: in-app notifications, types, and persistence port.
 */
export {
  assertNotSelfNotification,
  SelfNotificationError,
} from "./domain/notification"
export type {
  NotificationTargetType,
  NotificationType,
} from "./domain/notification"

export type {
  NewNotification,
  NotificationRecord,
  NotificationRepository,
} from "./ports/notification-repository"

export {
  createNotification,
  listNotifications,
  markAllRead,
  markRead,
  unreadCount,
} from "./application/notification-service"
export type {
  CreateNotificationInput,
  NotificationServiceDeps,
} from "./application/notification-service"

export {
  createNotificationStreamRegistry,
  notificationStreams,
} from "./application/notification-stream"
export type {
  NotificationHandler,
  NotificationStreamRegistry,
} from "./application/notification-stream"
