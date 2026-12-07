# Graph

`Docs / 03 Specs / Graph`

Status: Planned (Phase 1).

## Scope

Following, followers, blocking and muting between clients. This is the
behavioural spec for the graph context; the domain rules are in
`docs/01-domain/11-graph.md`.

## Following

- A signed-in client follows or unfollows another client from their profile.
- The follow is one-way and idempotent: following twice creates no second edge.
- Follower and following counts are derived, never stored twice.
- A follow creates a notification for the followed client (see
  `03-notifications.md`), unless the relationship is blocked.

## Followers and following lists

- Any client can see another client's public follower and following lists.
- A blocked relationship removes the pair from each other's lists.

## Blocking

- A client blocks another; the effect is symmetric: neither sees the other's
  posts, comments or profile.
- Blocking removes any follow in both directions and prevents new follows.
- The blocked client is not told they were blocked.

## Muting

- Muting is one-way and silent: the muter stops seeing the other's content; the
  muted client's access is unchanged.
- Muting does not remove an existing follow; the muter may still follow.

## Acceptance

- Following twice leaves exactly one edge.
- Following a client who blocked the actor is rejected.
- Blocking removes both follow directions and hides both profiles from each
  other.
- A blocked author's posts and comments disappear from the blocker's feeds and
  post pages.
- A muted author's posts disappear from the muter's feeds, but the author can
  still see the muter.
- Follow and unfollow produce the expected notification (follow only).
