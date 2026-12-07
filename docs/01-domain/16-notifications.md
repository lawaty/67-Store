# 16 — Notifications

`Docs / 01 Domain / Notifications`

Status: Decided (model) · Planned (services, Phase 1).

The notifications context tells a client about events that concern them. It is
delivery infrastructure with a small domain, not an event bus.

## Record

`Notification`: id, `recipientClientId`, type, optional `actorClientId`, target
type, target id, `readAt`, createdAt.

v1 types: new follower, comment on your post, reply to your comment, new course
enquiry, enquiry answered. Likes are deliberately not notified: noisy and low
value.

## Delivery

- In-app list and unread badge.
- Server-sent events to authenticated clients, extending the existing admin SSE
  transport (one mechanism, two audiences).
- No event bus and no queue. Producers (`graph`, `content`, `coaching`) call
  `notifications.create(...)` directly through the published language: one
  synchronous insert, honest at this scale.

## Invariants

- The recipient is a client (`clientId`), never an account or profile.
- A notification never leaks content the recipient cannot see; visibility is
  checked when the notification is created.
- Read state is per notification and per recipient.
- If one action must fan out to more than roughly a thousand recipients, or write
  latency becomes visible, creation moves to an outbox drained by the existing
  worker loop. That is the documented escape hatch, not a v1 component.

## Published language

`create(...)`, `list(recipientClientId)`, `markRead(notificationId)`,
`unreadCount(recipientClientId)`.

## Dependencies

`profiles` (actor and recipient rendering).

## Out of scope

Email, web push, FCM/APNs, digests, and direct messages. Push is added only when
a mobile or PWA surface exists and retention data justifies it.
