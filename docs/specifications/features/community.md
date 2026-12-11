# Community

`Docs / Specifications / Features / Community`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

Behavioral specification for the community features: profiles and identity,
following, contributions and the feed, notifications, verification, moderation,
coaching and guides, and reputation.

## Profiles and identity

### Purpose

Creating and editing a social profile, linking a game account, and viewing a
public persona. Authentication itself is unchanged and outside this spec.

### Actors

- Signed-in clients (profile owners).
- Guests (viewers only).
- Admins (maintain the taxonomy of roles and heroes).

### Preconditions

- A registered account exists. Guests never get a profile.

### Main scenario

A signed-in client who opens a social surface for the first time gets a profile
automatically, with no setup step: the handle defaults to the account username
made unique, the display name defaults to the username, and the profile is
reachable by its handle even before it is filled in. The client can then edit
display name, bio, avatar, interests, roles and heroes; roles and heroes come
from the admin-maintained taxonomy. A client can add a game profile (in-game
name, user id, server id) as a claim until verification proves it; the profile
page shows the badge only when the claim is verified.

### Alternative scenarios

- A handle change is allowed but rate-limited, and the client is warned that old
  links break.
- Public by default; the client may hide the profile.
- A blocked client cannot see the profile or its content.
- A hidden profile hides the persona surface, not the client's existing posts;
  moderation handles content.

### Business rules

See [identity](../../domain/contexts/identity.md).

### Acceptance criteria

- First social visit by a signed-in client creates exactly one profile.
- Handles are unique and URL-safe; a reserved route name is rejected.
- Editing roles and heroes is saved and is visible on the profile.
- Adding a game profile without verification shows no verified badge.
- A hidden profile looks like it does not exist to other clients but remains
  editable by its owner.

## Following (graph)

### Purpose

Following, followers, blocking and muting between clients.

### Actors

- Signed-in clients.

### Main scenario

A signed-in client follows or unfollows another client from their profile. The
follow is one-way and idempotent: following twice creates no second connection.
Follower and following counts always reflect the live connections. A follow
creates a notification for the followed client, unless the relationship is
blocked.

### Alternative scenarios

- Any client can see another client's public follower and following lists.
- A blocked relationship removes the pair from each other's lists.
- A client blocks another; the effect is symmetric: neither sees the other's
  posts, comments or profile. Blocking removes any follow in both directions and
  prevents new follows. The blocked client is not told they were blocked.
- Muting is one-way and silent: the muter stops seeing the other's content; the
  muted client's access is unchanged. Muting does not remove an existing follow.

### Business rules

See [community](../../domain/contexts/community.md).

### Acceptance criteria

- Following twice leaves exactly one connection.
- Following a client who blocked the actor is rejected.
- Blocking removes both follow directions and hides both profiles from each
  other.
- A blocked author's posts and comments disappear from the blocker's feeds and
  post pages.
- A muted author's posts disappear from the muter's feeds, but the author can
  still see the muter.
- Follow and unfollow produce the expected notification (follow only).

## Contributions and the feed

### Purpose

Writing posts, commenting, reacting, and reading a feed. No ranking, no direct
messages, no stories, no video in v1.

### Actors

- Signed-in clients.
- Guests, who may contribute anonymously with a distinct marker.

### Preconditions

- Creation is rate-limited per client over a short time window.

### Main scenario

A client writes a text post with a length limit, optionally with one image, and
comments one level deep (a reply to a comment is a comment on the same post).
Two views, both reverse-chronological: Following (posts by clients the viewer
follows) and All (recent public posts). Both apply one shared filter: the
viewer never sees posts or comments by clients they blocked or muted, and never
sees content that is not visible.

### Alternative scenarios

- A removed post is kept for the moderation record but is never shown.
- There is one reaction per client per post or comment, and reaction counts
  always reflect the live reactions.
- Every post and comment has a visibility state (visible, hidden, removed) from
  the start.

### Business rules

See [community](../../domain/contexts/community.md).

### Acceptance criteria

- A followed author's new post appears in the Following feed.
- A blocked author's posts appear in neither feed.
- A post hidden by moderation disappears from both feeds and its detail page.
- A client cannot post more than the rate limit within the window; the limit
  returns a clear error rather than a generic failure.
- Commenting on a removed post is rejected.

## Notifications

### Purpose

In-app notifications and delivery to signed-in clients. No email, no push, no
direct messages.

### Actors

- Signed-in clients (recipients).

### Main scenario

A notification is created straight away by the feature that caused the event,
with no separate message bus in v1. Triggers: someone follows you (recipient is
the followed client); someone comments on your post (recipient is the post
author); someone replies to your comment (recipient is the comment author). Likes
are not notified in v1. Delivery is an in-app list with an unread badge, plus
server-sent events per authenticated client reusing the transport that already
serves admin live updates.

### Alternative scenarios

- A notification records what happened, who acted, a link to the thing it
  concerns, and a read state. It belongs to its recipient, and the list and
  unread count are per recipient.
- A notification is never created for content the recipient may not see.
- Read state is per notification.
- Notifications referencing hidden or removed content are not shown.
- If one action must reach more than about a thousand recipients, notifications
  are prepared in the background instead of all at once. That is an escape
  hatch, not a v1 feature.

### Business rules

See [community](../../domain/contexts/community.md).

### Acceptance criteria

- Following a client creates one notification for the followee.
- Commenting creates one for the post author; replying creates one for the
  comment author.
- The badge count matches unread notifications.
- Server-sent events deliver a new notification without a page reload.
- No notification is created when the actor is blocked by the recipient.

## Verification

### Purpose

Player and account verification. A player is verified through the community MLBB
profile API, with manual player-ID/server-ID review as the fallback. Player
verification grants a claim, not a platform role. Expert verification is defined
separately in the coaching context.

### Actors

- Signed-in clients.
- Admins.

### Main scenario

Given a signed-in client with a saved game profile, when the client starts a
verification claim, the platform verifies the game identity through the MLBB
profile API and reads its profile statistics. Given a successful response, the
claim is confirmed and the profile shows a verified-player badge. Given the API
is unavailable or refuses the account, the client falls back to manual
verification by submitting player ID and server ID, and an admin confirms the
claim by hand. Given a failed verification, the claim is rejected with a clear
message and no badge is shown. Separately, an admin may grant verified-account
status to a notable account with a stated reason, shown as a verified-account
badge; there is no public application for this in v1.

### Alternative scenarios

- An unverified claim shows no badge.
- Evidence is private, kept to the minimum needed, who has seen it is recorded,
  and it can be deleted on request.
- Revoking a verification removes the corresponding badge.
- A verification grants a claim, not a platform role.
- Verification is best-effort and never blocks onboarding.

### Business rules

See [identity](../../domain/contexts/identity.md).

### Acceptance criteria

- A successful direct-API verification results in a verified-player badge.
- When the API is unavailable, a manual player-ID/server-ID verification still
  results in a verified-player badge.
- A failed verification is rejected with a clear message.
- A revoked verification removes the badge.
- Evidence is not readable by other clients.

## Moderation

### Purpose

Reporting content, the admin queue, hide-first enforcement, and the action log.
Moderation is an operating commitment as much as a feature.

### Actors

- Signed-in clients (reporters).
- Admins.

### Main scenario

Every post, comment and profile can be reported by signed-in clients. A report
says who reported it and what they reported, gives a reason from a fixed list
(harassment, hate, spam, sexual, violence, self-harm, other), may add an
optional note, and stays open until it is dealt with. A target auto-hides at
three distinct reporters; sexual and self-harm reports hide immediately at one
report. Hiding is reversible; removal is not re-shown to the author. The admin
queue shows open reports with the target preview and the reporters' count. The
enforcement ladder is dismiss, then hide, then remove, then suspend; suspension
is applied through the account, never by editing data by hand. Every action is
recorded permanently (who acted, on what, what they did, why, and when) and the
record cannot be edited or deleted.

### Alternative scenarios

- Reporter identity is not exposed to the reported client.
- A suspended client cannot sign in or act.

### Business rules

See [moderation](../../domain/contexts/moderation.md).

### Acceptance criteria

- Three distinct reports auto-hide the target.
- A sexual report hides it at once.
- The queue shows only open reports and lets an admin dismiss, hide, remove, or
  suspend.
- Every enforcement action is recorded exactly once.
- A suspended client cannot sign in or act.
- Reporter identity is not exposed to the reported client.

## Reputation

### Purpose

Reputation is earned through contributions and M4F evaluation. Community
feedback is a signal, not a penalty; only authorized M4F reviewers issue
penalties.

### Actors

- Registered users.
- Community members.
- Authorized M4F reviewers.

### Business rules

See [reputation](../../domain/contexts/reputation-and-benefits.md).

### Scenarios

**Scenario: A user makes a useful contribution**

- Given a registered user
- When the user publishes a contribution
- And the contribution receives a positive M4F evaluation
- Then the contribution may increase the user's reputation according to the applicable policy
- And the user's engagement level and benefits are recalculated if necessary.

**Scenario: A contribution receives negative feedback**

- Given a published contribution
- When community members react negatively
- Then the feedback is recorded as an evaluation signal
- But the user's reputation is not automatically reduced.

**Scenario: M4F confirms a violation**

- Given a contribution under manual review
- When an authorized M4F reviewer confirms a violation
- Then a penalty is recorded with its reason, reviewer and evidence
- And the user's reputation and applicable benefits are recalculated.

### Acceptance criteria

- A useful contribution may increase reputation according to policy.
- Negative feedback never reduces reputation automatically.
- A confirmed violation records a penalty and recalculates reputation and
  benefits.

## Coaching and guides

### Purpose

Coaching is a subsystem under the community; it provides tutoring and the team's standard guides.

### Actors

- Coaches (the M4F team: verified experts at the highest level, chosen by
  admins, holding the coach role).
- Normal users (tutees and readers).
- Admins (choose the team).

### Main scenario

A coach reviews a player's own games and advises them. The M4F team publishes
standard guides in their own section, separate from the global feed. Expertise
alone does not grant benefits; membership is distinct from reputation and
credentials.

### Alternative scenarios

- Coaching is tutoring, not authored lessons: no courses, no listings, no
  marketplace.
- Team members are chosen by admins from the highest-level verified experts.
- Guides are published in their own section, separate from the global feed.

### Business rules

See [coaching](../../domain/contexts/coaching.md).

### Acceptance criteria

- A coach can review a player's games and advise them.
- Standard guides appear in their own section, separate from the global feed.
- Only the M4F team can publish standard guides.
