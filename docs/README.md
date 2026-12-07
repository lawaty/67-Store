# 4FuN — Documentation

`Docs`

4FuN is a social platform for Mobile Legends: Bang Bang players — real game
identities, player community, and verified expert coaching — where the top-up
shop is one section, not the product.

This file is the only index. Do not re-list the tree anywhere else.

## Layers

| Layer | Answers | Numbering |
| --- | --- | --- |
| [00 Method](00-method/README.md) | how we build and test, and how docs are written | fixed |
| [01 Domain](01-domain/README.md) | what the platform is and its ubiquitous language | 01–09 platform · 10–19 community · 20–29 commerce |
| [02 Architecture](02-architecture/README.md) | how the software is put together | sequential |
| [03 Specs](03-specs/README.md) | what each deliverable must do | 01–09 platform · 10–19 community · 20–29 commerce · 30–39 operations |

Status lines: `Decided` (agreed, not necessarily built) · `Building` (code in
progress) · `Planned` (named, not written or built) · `Historical` (no longer
current).

## Current state — Phase 0

The platform is being reworked from a top-up store into a community product.
Phase 0 — identity and bounded contexts — is in progress. The shop keeps working.

- Code: seven social zones scaffolded (`profiles`, `graph`, `content`,
  `moderation`, `verification`, `coaching`, `notifications`); no services yet.
- Canonical identity decision: [02 Identity](01-domain/02-identity.md).
- Production domain `moba-4fun.lol` is not live.

Phase map: **0** anchor · **1** community core · **2** trust + brand inversion ·
**3** coaching listings, public launch · **4** evidence-driven extras.

## 00 — Method

| Page | Answers |
| --- | --- |
| [README](00-method/README.md) | How is the method section organised? |
| [01 TDD Rules](00-method/01-tdd.md) | How is work tested and behaviour preserved? |
| [02 DDD Modeling Rules](00-method/02-ddd.md) | How is the domain model shaped and how may it change? |

## 01 — Domain

Platform and community are the product; commerce is one section.

**Platform**

| Page | Answers | Status |
| --- | --- | --- |
| [01 Overview](01-domain/01-overview.md) | What is 4FuN, who does it serve, what are its surfaces? | Decided |
| [02 Identity](01-domain/02-identity.md) | Who is the party, what is auth vs persona, how is trust represented? | Decided |
| [03 Glossary](01-domain/03-glossary.md) | What is the ubiquitous language? | Defined |

**Community** — planned, Phase 1–3 (files are created as their red tests are
written): `04-taxonomy` · `10-profiles` · `11-graph` · `12-content` ·
`13-moderation` · `14-verification` · `15-coaching` · `16-notifications`.

**Commerce** — the shop capability (moving to 21–25 in the rework):

| Page | Answers | Status |
| --- | --- | --- |
| [02 Distributors](01-domain/02-distributors.md) | Who supplies top-ups? → 21 | Decided |
| [04 Pricing and markup](01-domain/04-pricing-markup.md) | How are prices resolved and snapshotted? → 22 | Draft |
| [05 Treasury](01-domain/05-treasury.md) | Funding lots, WAC, consumption, reserve. → 23 | Draft |
| [06 Credits](01-domain/06-credits.md) | Coins, wallets, deposits, coverage. → 24 | Draft |
| [07 Orders](01-domain/07-orders.md) | Order aggregate and financial snapshot. → 25 | Draft |

## 02 — Architecture

| Page | Answers |
| --- | --- |
| [README](02-architecture/README.md) | How is the architecture section organised? |
| [01 Overview](02-architecture/01-overview.md) | Users, systems, containers. |
| [02 Distributor Integration](02-architecture/02-distributor-integration.md) | How distributor APIs are called. |
| [03 P2P Rate Integration](02-architecture/03-p2p-rate-integration.md) | How the USDT/EGP rate is fetched and cached. |
| [04 Components](02-architecture/04-components.md) | Components inside the web app. |
| [05 Deployment](02-architecture/05-deployment.md) | Runtime, env, migrations, jobs, deployment. |
| [06 Money unit](02-architecture/06-money-unit.md) | Money precision and unit rules. |

The context map (`02-contexts-and-zones`, planned) will declare the seven social
zones, the commerce contexts, and the boundary rules.

## 03 — Specs

| Page | Answers |
| --- | --- |
| [README](03-specs/README.md) | How is the specs section organised? |
| [01 Web App](03-specs/01-web-app.md) | What must the platform web app do? |
| [02 Distributor API](03-specs/02-distributor-api.md) | The G2Bulk adapter contract. |
| [04 Scripts](03-specs/04-scripts.md) | Operations tooling (to merge into the runbook). |
| [05 Payments](03-specs/05-payments.md) | How client money is taken and reconciled. |
| [06 Back Office](03-specs/06-back-office.md) | What the admin back office does. |
| [07 Treasury and credits](03-specs/07-treasury-and-credits.md) | How USDT is held, priced, and sold as coins. |
| [09 Legal and consent](03-specs/09-legal-pages-and-checkout-consent.md) | Legal pages and policy consent. |
| [10 Cart](03-specs/10-cart.md) | Cart and checkout behaviour. |
| [10 Operations runbook](03-specs/10-operations-runbook.md) | Live ops: services, backups, probe, releases. |
| [JNY-001 Guest buys a top-up](03-specs/journeys/JNY-001-guest-buys-topup-end-to-end.md) | Guest top-up journey. |

Planned community specs: `10-profiles-and-identity` · `11-feed-and-content` ·
`12-moderation` · `13-verification` · `14-coaching` · `03-notifications`.
Planned operations and archive moves: `30-operations-runbook`;
`_archive/coin-switch-runbook`.

## Payments at launch

Custom checkout, not a third-party gateway: the customer transfers to the
platform's bank or wallet, submits the reference, and the platform matches it
against ingested transactions (planned service). The former third-party gateway has been removed; the provider port remains and the platform's own adapter is the only payment provider beyond wallet coins. Refunds are manual at launch; markup and EGP
conversion are dashboard configuration.
