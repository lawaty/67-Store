# 07 — Orders

`Docs / 01 Domain / Orders`

> The shop is one section of the platform (see [01 Overview](01-overview.md)).
> This document defines the shop's capability: the order aggregate and its financial snapshot.

Status: draft

## Scope

The order as an aggregate: its fields, its lifecycle, and the financial attribution captured when it is placed. Pricing is owned by [04 Pricing and markup](22-pricing-markup.md); the cost basis by [05 Treasury](23-treasury.md).

## Order

Aggregate root: one client, one product, one player, one sell price, one status, one source. Owns its distributor order id. An order may belong to a [checkout](../03-specs/20-cart.md); when it does, its payment reference belongs to the checkout's single payment. The order's own invariants, snapshot and fulfilment are unchanged.

| Field | Meaning |
| --- | --- |
| client | The buyer (`Client`). |
| product | The catalogue denomination (`Product`). |
| player | The player identity (`Player`: `userId`, `serverId`). |
| sell price | One sell price for the order. |
| status | The order lifecycle status (`CREATED`, `AWAITING_PAYMENT`, `PAID`, `FULFILLING`, `DELIVERED`, `FAILED`, `EXPIRED`, `REFUNDED`). |
| source | `STOREFRONT` (default) or `MANUAL`. |
| payment reference | The provider charge reference for the order's payment; for an order in a checkout, the checkout's single payment. |
| distributor order id | The distributor order id owned by the order. |
| `priceValue` | Sell price in USD milli. |
| `costValue` | Distributor cost snapshot at creation, in USD milli. Nullable for older rows. |
| `coinsConsumed` | Coins consumed for the order. The order stores `coinsConsumed`; if another source names this field `coinsCharged`, `coinsConsumed` is the stored name. |
| `markupPercent` | Markup snapshot applied to the order (hundredths of a percent). |
| `discountValue` | Discount amount in milli. |
| `promoCodeId` | The promo code applied to the order. |
| `playerName` | Verified in-game name returned by the distributor. |
| `wacEgpValue` | WAC at the moment the order was placed, in EGP piasters. Nullable snapshot. |
| `cogsEgpValue` | `cost × WAC`, in EGP piasters. Nullable snapshot. |
| `tradingMarginValue` | Sell price minus distributor cost, in USD milli. Nullable snapshot. |

A manual order is an ordinary order with source `MANUAL`, created by staff for a registered client at the catalogue price with the client's normal VIP markup, created unpaid in `AWAITING_PAYMENT`. It is paid from the client's wallet, appears in the client's profile, is fulfilled normally through the distributor, and refunds coins to the wallet if it fails.

## Lifecycle

```mermaid
stateDiagram-v2
    CREATED --> AWAITING_PAYMENT
    AWAITING_PAYMENT --> PAID
    AWAITING_PAYMENT --> EXPIRED
    PAID --> FULFILLING
    FULFILLING --> DELIVERED
    FULFILLING --> FAILED
    FAILED --> REFUNDED
```

Only `PAID` may start fulfilment, and `FULFILLING` covers both distributor `PENDING` and `PROCESSING`.

## Financial snapshot

Every order saves the values that must not drift afterwards:

| Field | Meaning |
| --- | --- |
| `costValue` | Distributor cost in USD milli. |
| `wacEgpValue` | WAC at the moment the order was placed, in EGP piasters. |
| `cogsEgpValue` | `cost × WAC`, in EGP piasters. |
| `tradingMarginValue` | Sell price minus distributor cost, in USD milli. |
| `coinValue` | USD cents per coin at placement. |
| `priceCoins` | Derived from the USD sell price and the order's coin value; not stored. |
| `currencyReceived` | Recorded on the deposit that issued the coins; an order does not attribute coins to one deposit. |

The order's sell price stays in USD milli; coins are derived from it.

## Invariants

- Every delivered order has a snapshot and one matching consumption.
- A failed order consumes nothing and refunds at most once.

## Links

- [04 Pricing and markup](22-pricing-markup.md)
- [05 Treasury](23-treasury.md)
- [06 Credits](24-credits.md)
- [03 Glossary](03-glossary.md)
