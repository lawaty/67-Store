# Notifications

`Docs / 03 Specs / Notifications`

Status: Planned (Phase 1).

## Scope

In-app notifications and delivery to signed-in clients. No email, no push, no
direct messages.

## What triggers a notification

| Event | Recipient |
| --- | --- |
| Someone follows you | the followed client |
| Someone comments on your post | the post author |
| Someone replies to your comment | the comment author |
| A client enquires about your course | the expert |
| An expert answers an enquiry | the requester |

Likes are not notified in v1.

## Delivery

- An in-app list with an unread badge.
- Server-sent events per authenticated client, reusing the transport that already
  serves admin live updates.
- Producers call the notifications context directly; there is no event bus.

## Contract

A notification carries its recipient (`clientId`), type, optional actor, target
type and id, and read state. The list and unread count are per recipient. A
notification is never created for content the recipient may not see.

## Rules

- Read state is per notification.
- Notifications referencing hidden or removed content are not shown.
- If one action must fan out to more than about a thousand recipients, creation
  moves to an outbox drained by the worker loop. That is an escape hatch, not a
  v1 component.

## Acceptance

- Following a client creates one notification for the followee.
- Commenting creates one for the post author; replying creates one for the
  comment author.
- The badge count matches unread notifications.
- SSE delivers a new notification without a page reload.
- No notification is created when the actor is blocked by the recipient.

Why the platform range: notification delivery is cross-cutting infrastructure shared by every context, so its spec sits at 01–09 while its domain page stays at `16-notifications.md`.
