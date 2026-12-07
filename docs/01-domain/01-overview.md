# 01 — Domain Overview

`Docs / 01 Domain / Overview`

Status: Decided — Phase 0.

## What 4FuN is

4FuN is a social platform for Mobile Legends: Bang Bang players — real game
identities, player community, and verified expert coaching — where the top-up
shop is one section, not the product.

A player links their game account, builds a profile around the roles and heroes
they play, follows other players, posts and comments, and finds verified experts
who teach a role or a hero. The shop at `/top-up` sells diamonds and passes; it
is a section of the platform, not its definition.

## Who it serves

**Players** are the party: `Client`. They own one account for both the community
and the shop. Guests can still buy from the shop without an account; they cannot
post or follow.

**Experts** are players with a per-role or per-hero credential granted by
verification. They are not a separate account type.

**Distributors** are suppliers to the shop section, not parties to the platform.
The first is G2Bulk. See [02 Distributors](21-distributors.md), which moves to
number 21 in the documentation rework.

## Surfaces

| Surface | Priority | Status |
| --- | --- | --- |
| Community (feed, profiles, coaching) | Primary | Phase 1–3 |
| Shop (`/top-up`) | One section | Working |
| Back office (`/management`) | Platform-wide | Working, extending |
| Mobile apps | Later, undecided | Not started |

The community is the first surface. The shop keeps working throughout the pivot.

## The platform in one table

| Area | Contexts | Status |
| --- | --- | --- |
| Identity | identity decision, profiles | Phase 0–1 |
| Community | graph, content, moderation, notifications | Phase 1 |
| Trust | verification, taxonomy | Phase 2 |
| Education | coaching | Phase 3 |
| Commerce | catalogue, cart, checkout, ordering, payments, fulfilment, promos, wallet, treasury | Working |

The canonical identity model is [02 Identity](02-identity.md). The context map
that fixes how these areas may depend on each other is planned as
`02-architecture/02-contexts-and-zones.md`.

## The shop as a capability

The shop's vocabulary — distributors, pricing and markup, treasury, credits,
orders — is real and hard-won. It describes one capability of the platform. Read
it as commerce, not as the product:

- [Distributors](21-distributors.md) — who supplies top-ups.
- [Pricing and markup](22-pricing-markup.md) — how sell prices are resolved.
- [Treasury](23-treasury.md) — the USDT basis behind coin sales.
- [Credits](24-credits.md) — coins, wallets, deposits, coverage.
- [Orders](25-orders.md) — the order aggregate and its financial snapshot.

These move to numbers 21–25 in the documentation rework. A thin
`20-commerce.md` will anchor them.

## Payments at launch

Launch payments use a custom checkout, not a third-party gateway. The customer
transfers to the platform's bank or wallet, submits the transaction reference,
and the platform matches it against transactions ingested from the operators'
devices. That ingestion and matching service is planned and is separate from the
community phases. The former third-party gateway has been removed; the provider port remains and the platform's own adapter is the only payment provider beyond wallet coins.

Refunds at launch are handled manually. Markup and the EGP conversion are
dashboard configuration, not code decisions.
