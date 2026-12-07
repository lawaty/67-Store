# 08 — Social platform decisions (SUPERSEDED)

> **Superseded.** Do not use this file as a source of truth and do not extend it.
> It is kept only until its content is fully redistributed, then deleted:
> identity and trust → [02 Identity](02-identity.md); taxonomy → `04-taxonomy.md`;
> moderation → `13-moderation.md`; coaching and course payments → `15-coaching.md`;
> the context map → `02-architecture/02-contexts-and-zones.md`; the phase map →
> [docs/README](../README.md).

## D1 — The community is the product; the shop is a section

The brand's primary surface is the MLBB community. The top-up store is reached via
`/top-up`, not `/`. Logged-in `/` is the feed. The inversion happens once, in Phase 2,
while there are zero web customers and `moba-4fun.lol` does not exist.

## D2 — Seven bounded contexts, not one `social` zone

The codebase already treats `cart`, `checkout`, `ordering` and `payments` as separate
zones. A single `social` zone would make the boundary test meaningless. `feed` is not a
context: it is a query over `content` + `graph`.

| Context | Owns | May import |
|---|---|---|
| `profiles` | `SocialProfile`, taxonomy joins | `accounts` |
| `graph` | `Follow`, `Block`, `Mute` | `profiles` |
| `content` | `Post`, `Comment`, `Reaction`, status, feed queries | `profiles`, `graph` |
| `moderation` | `Report`, `ModerationAction`, queue, enforcement | `content`, `profiles`, `accounts` |
| `verification` | `VerificationRequest`, `ExpertCredential` | `profiles` |
| `coaching` | `CourseListing`, `CourseEnquiry`, expert onboarding | `verification`, `profiles` |
| `notifications` | `Notification`, in-app + SSE delivery | `profiles` |

Edges form a DAG. Deliberate deviation from the advisory draft: `content` does **not**
import `moderation` (the advisory listed both directions, which is a cycle). Reports are
created by `moderation`; hiding a post is `moderation` → `content`.

All contexts keep the existing shape: pure domain, Prisma repository under
`src/infrastructure/prisma/`, `index.ts` barrel, registered in `container.ts` as a typed
sub-object (`container.profiles`, …). There is no `container.social` blob.

## D3 — Identity anchor

`Client` is the party. **Every social row keys on `clientId`**, never on profile or
account. This survives handle changes and any future persona work.

- `ClientAccount` stays pure auth: "who logged in", never "are they verified" or "who
  follows them".
- `SocialProfile` is 1:1 with `Client`, keyed by `clientId @unique`, with `handle @unique`
  (defaults to the account username, editable) and display fields. Provisioned lazily on
  first social use, so store-only visitors create no rows.
- `GamingProfile` stays a verifiable claim; it is not the persona.
- One persona per client in v1. Multiple personas is refused.

## D4 — Trust is data, not permissions

Three tiers, one mechanism, all rows with evidence, reviewer, timestamps and revocation:

1. **Verified player** — a `GamingProfile` proven to belong to the client. No Moonton
   public API exists (judgement); evidence is a name-code challenge (platform issues a
   code, user puts it in their in-game name/bio, admin confirms) or screenshot review.
2. **Verified account** — manual admin grant with a reason. No criteria invented before
   there are users.
3. **Verified expert** — `ExpertCredential` scoped to one role *or* one hero. Per-scope is
   the point: "verified Johnson coach" is credible; "verified gamer" is noise.

No RBAC. Three actor classes: client, admin (existing separate cookie), system. When
non-owner moderators are eventually needed, add a `StaffMember` table — never roles on
`Client`.

## D5 — Taxonomy is reference data

`GameRole` (gold / exp / mid / jungler / roam; seeded once) and `Hero` (slug, name,
primary role, active) are database rows, admin-maintained at `/management/taxonomy`.
Heroes are soft-deactivated, never deleted: posts and credentials reference them. No
auto-sync with Moonton. Profile links use join tables (`SocialProfileRole`,
`SocialProfileHero`), because MariaDB has no arrays and "find coaches for hero X" must be
queryable.

## D6 — Moderation is in the first migration

`Report` (reason taxonomy: harassment, hate, spam, sexual, violence, self-harm, other;
status; reviewer; action), `status` on every UGC row, `Block`/`Mute`, and an immutable
`ModerationAction` log (who, when, why). Hide-first: auto-hide at 3 unique reporters,
instant hide for sexual/self-harm. Creation rate limits use DB window counts per
`clientId` (no Redis). Suspension goes through `accounts` (`Client.suspended`).

## D7 — Payments stay out of v1

Courses are listings + enquiries. `priceDisplay` is text, not money. An expert's contact
is revealed on acceptance. Phase 4, if ever: closed-loop coins — users buy coins through
the existing payment rails, spend them on courses, experts accrue a coin balance spendable
in the store. This avoids building EGP payout rails for individuals.

## Refuse list (v1)

Feed ranking · direct messages · push/FCM · course payments · mobile app · gamification ·
multi-game · groups/guilds · stories · multiple personas · AI moderation.

Re-read this list whenever a new "wouldn't it be cool if" arrives.

## Phase map

0 anchor (this document, zones, migration #1, taxonomy seed) · 1 community core (profiles,
graph, content, notifications, moderation floor, soft launch) · 2 trust + brand inversion
· 3 coaching listings, public launch · 4 evidence-driven extras.

The one thing that must be right before the first social migration lands: the `clientId`
anchor, the seven zones, and the unchanged auth boundary.
