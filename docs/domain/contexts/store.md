# Store

`Docs / Domain / Contexts / Store`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

The top-up store is a subsystem under the community. It lets players buy MLBB top-ups through the platform's own checkout, with no third-party gateway.

## Responsibilities

- Catalogue and pricing of top-up products.
- The cart and its quantities.
- Checkout and its atomic write.
- Payments through the platform's own custom checkout.
- Orders and fulfilment through the distributor.
- The treasury basis that funds orders.

## Boundaries

The store is a subsystem under the community. It does not own identity, reputation, or moderation. It consumes identity (the client and their StorePurchaseTier) and may consume benefits granted by reputation.

## Actors

- Clients, as guests or registered players, who buy top-ups.
- Admins and operators, who manage catalogue, pricing, treasury, and orders.
- The distributor, which delivers top-ups and reports outcomes.

## Ubiquitous language

Commerce terms are defined in the [Glossary](../glossary.md).

## Business rules

- One active cart per client per game.
- Quantities are 1–20 per product.
- A guest's cart is kept in their browser and merges into their account cart on sign-in.
- Checkout is atomic: all or nothing.
- The platform's own custom checkout (bank or wallet transfer with reference matching) is the only payment method.
- A confirmation never pays twice.
- Unpaid payments expire after 60 minutes; the order stays resumable.
- Only a paid order is fulfilled.
- Publishing is the only way a customer-facing price changes.
- The price guard blocks stale-cost orders.
- An order consumes the treasury when delivered; a failed order consumes nothing.
- One promo per checkout, validated before the order exists, consumed once, never below cost.
- The buyer's StorePurchaseTier sets the price level; it is distinct from engagement level.
- Prices shown to buyers use the treasury's weighted-average cost, never the market quote.

## Workflows

- Browse → cart → checkout → payment → fulfilment → delivered.
- Funding the treasury.

## Entities

- Product
- Cart
- Checkout
- Order
- Payment
- Funding
- The weighted-average cost basis

## Invariants

- Every delivered order has a snapshot and one matching treasury consumption.
- A failed order consumes nothing and is refunded at most once.
- A reserve bucket balance is never negative.
- The weighted-average cost depends only on funding lots; an order consumption cannot change it.

## Dependencies

- [Identity](identity.md) (client, StorePurchaseTier)
- [Integrations](../../architecture/integrations.md) (G2Bulk, Binance P2P)
- [Reputation and benefits](reputation-and-benefits.md) (benefits may be consumed here)

## Open questions

- Transaction ingestion and matching for the custom checkout are planned; until then matching is operator-assisted.
- Refunds are recorded by an operator at launch.
" docs/domain/contexts/store.md