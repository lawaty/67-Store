/**
 * Notification domain: types and invariants for in-app notifications.
 */
export type NotificationType =
  | "NEW_FOLLOWER"
  | "COMMENT"
  | "REPLY"
  | "COURSE_ENQUIRY"
  | "ENQUIRY_ANSWERED"

export type NotificationTargetType = "POST" | "COMMENT" | "PROFILE" | "COURSE" | "ENQUIRY"

export class SelfNotificationError extends Error {
  readonly name = "SelfNotificationError"

  constructor() {
    super("actor and recipient must be different")
  }
}

/**
 * Rejects a notification whose actor is also its recipient. A null actor means
 * a system-generated notification and is always allowed.
 */
export function assertNotSelfNotification(
  actorId: string | null,
  recipientId: string,
): void {
  if (actorId !== null && actorId === recipientId) {
    throw new SelfNotificationError()
  }
}
