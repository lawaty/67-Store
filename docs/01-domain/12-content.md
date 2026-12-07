# 12 — Content

`Docs / 01 Domain / Content`

Status: Decided (model) · Planned (services, Phase 1).

The content context owns what clients publish: posts, comments and reactions,
and the queries that compose a feed.

## Aggregates

| Aggregate | Fields | Notes |
| --- | --- | --- |
| Post | id, `authorClientId`, body, optional media, `status`, createdAt, editedAt | authored by a client, not a profile |
| Comment | id, `postId`, `authorClientId`, body, `status`, createdAt | one level deep in v1 |
| Reaction | target (post or comment), `clientId`, kind | unique per client per target |

Every UGC row carries a `status` (`visible` / `hidden` / `removed`) from the first
migration. Moderation transitions it; content never decides policy.

## Feed

The feed is a query, not a context. Two views:

- **Following** — posts by clients the viewer follows, reverse-chronological,
  excluding blocked and muted authors.
- **All** — recent public posts, same exclusions.

No ranking in v1. Engagement counts are recorded because they are free, not used
to order the feed.

## Invariants

- A post or comment is authored by exactly one client.
- Blocked and muted relationships are applied to every list and to the feed query
  through one shared filter, not re-implemented per page.
- Creation is rate-limited per client (counts over a window in the database; no
  external queue).
- Content is soft-deleted: `removed` rows stay for moderation audit.

## Published language

`createPost`, `createComment`, `react`, `getPost`, `listPostComments`,
`listFeed({ viewerClientId, scope })`, and read-only `PostView` / `CommentView`.

## Dependencies

`profiles` (author rendering) and `graph` (visibility filter). It does **not**
import `moderation`: hiding and removing are performed by `moderation` calling
into content.

## Out of scope

Reports and enforcement (moderation), notifications (notifications), feed ranking,
direct messages, stories and live video (all refused in v1).
