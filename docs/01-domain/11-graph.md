# 11 — Graph

`Docs / 01 Domain / Graph`

Status: Decided (model) · Planned (services, Phase 1).

The graph context owns the relationships between clients: follow, block, mute.
It answers "who is connected to whom", never "what did they post".

## Edges

| Edge | Shape | Meaning |
| --- | --- | --- |
| Follow | one-way, `(followerClientId, followeeClientId)` unique | the follower subscribes to the followee's public activity |
| Block | one-way record, enforced both ways | neither client sees the other's content or can follow them |
| Mute | one-way | the muting client stops seeing the other's content, silently |

Clients are identified by `clientId`, never by handle or account id.

## Rules

- A client cannot follow, block or mute itself.
- Blocking removes any existing follow in both directions and prevents new ones.
- Block is symmetric in effect, asymmetric in record: the blocker's row is the
  source of truth, and `blockedBetween(a, b)` answers for both directions.
- Muting changes what the muter sees; it does not change what others see.
- Counts are derived from rows, not stored twice.

## Published language

`isFollowing(a, b)`, `follow/ unfollow`, `block/ unblock`, `mute/ unmute`,
`followers(clientId)`, `following(clientId)`, `blockedBetween(a, b)`, and
`visibleAuthorIds(clientId)` — the set content and feed use to exclude authors
the viewer must not see.

## Dependencies

`profiles` (to resolve the people being connected). The graph does not depend on
content or notifications; callers create notifications.

## Out of scope

Content, feed composition, notifications, and any notion of "friends" (mutual
follow is derived, not stored).
