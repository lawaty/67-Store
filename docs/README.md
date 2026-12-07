# 4FuN — Documentation

`Docs`

4FuN is a social platform for Mobile Legends: Bang Bang players — real game
identities, player community, and verified expert coaching — where the top-up
shop is one section, not the product.

This file is the only index. Do not re-list the tree anywhere else.

## Layers

| Layer | Answers | Numbering |
| --- | --- | --- |
| [Method](00-method/README.md) | how we build, test and write docs | fixed |
| [Domain](01-domain/README.md) | what the platform is and its ubiquitous language | 01–09 platform · 10–19 community · 20–29 commerce |
| [Architecture](02-architecture/README.md) | how the software is put together | sequential |
| [Specs](03-specs/README.md) | what each deliverable must do | 01–09 platform · 10–19 community · 20–29 commerce · 30–39 operations |

Status lines: `Decided` (agreed, not necessarily built) · `Building` (code in
progress) · `Planned` (named, not written or built) · `Working` (implemented and
running) · `Historical` (no longer current).

## Current state — Phase 0

The platform is being reworked from a top-up store into a community product.
Phase 0 — identity and bounded contexts — is in progress. The shop keeps working.

- Code: seven social zones scaffolded (`profiles`, `graph`, `content`,
  `moderation`, `verification`, `coaching`, `notifications`); no services yet.
- Canonical identity decision: [Identity](01-domain/02-identity.md).
- Commerce is documented as a capability, starting at [Commerce](01-domain/20-commerce.md).
- Production domain `moba-4fun.lol` is not live.

Phase map: **0** anchor · **1** community core · **2** trust + brand inversion ·
**3** coaching listings, public launch · **4** evidence-driven extras.

## 00 — Method

| Page | Answers |
| --- | --- |
| [README](00-method/README.md) | How is the method section organised? |
| [TDD Rules](00-method/01-tdd.md) | How is work tested and behaviour preserved? |
| [DDD Modeling Rules](00-method/02-ddd.md) | How is the domain model shaped and how may it change? |
| [Documentation Rules](00-method/03-documentation.md) | How are docs written, layered and kept truthful? |

## 01 — Domain

| Group | Pages |
| --- | --- |
| [Platform and community](01-domain/README.md) | 01 Overview · 02 Identity · 03 Glossary · 04 Taxonomy · 10 Profiles · 11 Graph · 12 Content · 13 Moderation · 14 Verification · 15 Coaching · 16 Notifications |
| [Commerce](01-domain/20-commerce.md) | 20 Commerce · 21 Distributors · 22 Pricing and markup · 23 Treasury · 24 Credits · 25 Orders |

## 02 — Architecture

[Index](02-architecture/README.md) — 01 Overview · 02 Contexts and zones ·
03 Distributor integration · 04 P2P rate · 06 Money unit ·
07 Deployment.

## 03 — Specs

[Index](03-specs/README.md) — Platform 01–04 · Community 10–14 · 17 Graph · Commerce 20–23 ·
Operations 30 · journeys · stories · archive.

## Payments at launch

Custom checkout, not a third-party gateway: the customer transfers to the
platform's bank or wallet, submits the reference, and the platform matches it
against ingested transactions (planned service). Wallet coins are the other
method. Refunds are manual at launch; markup and EGP conversion are dashboard
configuration.

## Archive

[`_archive/coin-switch-runbook.md`](_archive/coin-switch-runbook.md) — historical,
one-time migration. Not current guidance.
