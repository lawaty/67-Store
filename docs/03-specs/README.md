# Specs

`Docs / 03 Specs`

What each deliverable must do. Status lines: `Decided`, `Building`, `Planned`,
`Working`, `Historical`.

## Platform

| Page | Delivers | Status |
| --- | --- | --- |
| [Web App](01-web-app.md) | The community web app and the `/top-up` section. | Building |
| [Back Office](02-back-office.md) | Admin: pricing, orders, moderation, verification, taxonomy, coaching. | Building |
| [Notifications](03-notifications.md) | In-app notifications and SSE delivery. | Planned |
| [Legal and consent](04-legal-and-consent.md) | Legal pages, community conduct, checkout consent. | Building |

## Community

| Page | Delivers | Status |
| --- | --- | --- |
| [Profiles and identity](10-profiles-and-identity.md) | Profile creation, editing, game-account linking. | Planned |
| [Feed and content](11-feed-and-content.md) | Posts, comments, reactions, feed. | Planned |
| [Moderation](12-moderation.md) | Reporting, hide-first, queue, enforcement. | Planned |
| [Verification](13-verification.md) | Player, account and expert verification. | Planned |
| [Coaching](14-coaching.md) | Expert onboarding, course listings, enquiries. | Planned |
| [17 Graph](17-graph.md) | Follow, followers, block, mute. | Planned |

## Commerce

| Page | Delivers | Status |
| --- | --- | --- |
| [Cart](20-cart.md) | Cart and checkout behaviour. | Building |
| [Payments](21-payments.md) | Custom checkout and wallet coins. | Building |
| [Distributor API](22-distributor-api.md) | The G2Bulk adapter contract. | Building |
| [Treasury and credits](23-treasury-and-credits.md) | USDT funding, pricing and coin sales. | Building |

## Operations

| Page | Delivers | Status |
| --- | --- | --- |
| [Operations runbook](30-operations-runbook.md) | Services, backups, probe, releases, scripts. | Working |

## Journeys and stories

- [JNY-001 Guest buys a top-up](journeys/JNY-001-guest-buys-topup-end-to-end.md)
- [STF-001 Buy a top-up with the custom checkout](stories/STF-001-buy-topup-with-custom-checkout.md)
- [STF-002 Reject an invalid player](stories/STF-002-reject-invalid-player.md)
- [STF-003 Apply a promo code](stories/STF-003-apply-promo-code.md)
- [CRD-002 Deposit rejected beyond available USDT](stories/CRD-002-deposit-rejected-beyond-free-usdt.md)

## Archive

- [Coin switch runbook](../_archive/coin-switch-runbook.md) — historical, one-time.
