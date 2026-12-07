# Identity

`Docs / 01 Domain / Identity`

Status: Decided — Phase 0.

4FuN has one identity model for the whole platform. The shop and the community
share the same party; there is no second account system and no role system.

## The party is the client

`Client` is the party. Every social row keys on `clientId` — follows, posts,
comments, reports, notifications, credentials. No social table keys on the
profile or the account. A handle change, a display-name change, or a future
persona never migrates data.

## The account is only authentication

`ClientAccount` answers "who logged in": email, username, password hash, avatar.
It never answers "are they verified", "who follows them", or "what may they do".
Authentication stays small and boring; that is the point.

## The profile is the public persona

`SocialProfile` is 1:1 with `Client`:

- `clientId @unique` — the anchor.
- `handle @unique` — the public slug at `/u/{handle}`, defaulting to the account
  username, editable.
- `displayName`, `bio`, `avatarUrl`, `interests`, status.

It is provisioned lazily on the first social action or first social visit by a
signed-in client, so a store-only visitor never creates a profile row and never
sees a "create your profile" wall.

`GamingProfile` is not the persona. It stays a claim about a game account —
in-game name, user id, server id — that verification can prove.

One persona per client in v1. Multiple personas is refused: moderation and trust
both collapse when one human can be five people.

## Trust is data, not permissions

There is no RBAC. Three actor classes exist: client, admin (the existing separate
admin cookie), and system (workers). Verification grants are rows, not roles.

Three tiers, one mechanism — each a row with evidence, reviewer, timestamps and
revocation:

| Tier | Meaning | Evidence |
| --- | --- | --- |
| Verified player | a gaming profile proven to belong to the client | name-code challenge: the platform issues a code, the player puts it in their in-game name or bio, an admin confirms; or screenshot review |
| Verified account | a notable account, granted manually | admin grant with a stated reason |
| Verified expert | skill in one role or one hero | an expert credential scoped to a role or hero, reviewed by an admin |

Per-scope expertise is the point: "verified Johnson coach" is credible;
"verified gamer" is noise. The verification context that owns these records is [Verification](14-verification.md); the taxonomy it references is [Taxonomy](04-taxonomy.md).

When non-owner moderators are eventually needed, add a `StaffMember` table.
Never bolt roles onto `Client`.

## Consequences for every later table

- Social foreign keys use `clientId`, never `accountId`.
- No table gets a `role` column.
- Suspension is `Client.suspended`, enforced by accounts. Moderation suspends
  through accounts, never by editing rows by hand.
- Deleting an account does not silently delete a client's social data; it is an
  explicit account/moderation operation with stated rules.

## What this decides for the rework

This is the Phase 0 anchor. Before the first social migration lands, the
`clientId` anchor, the pure-auth account, the 1:1 profile, and the trust-as-data
model must all be true. Every later table then has an obvious home.
