# 05 — Treasury

`Docs / 01 Domain / Treasury`

> The shop is one section of the platform (see [01 Overview](01-overview.md)).
> This document defines the shop's capability: the USDT basis behind coin sales.

Status: draft

## Scope

The USDT the store pre-funds with the distributor, its funding lots, WAC, consumption by orders, rounding, and the per-product reserve buckets. Credit and coin issuance live in [06 Credits](24-credits.md); the order snapshot lives in [07 Orders](25-orders.md).

## Units and cost basis

USDT is the treasury unit, carried as integer milli-USDT (1 USDT = 1,000 milli-USDT). EGP is the cost basis: each funding lot records the total EGP paid including fees, and WAC, COGS and FX-facing values are expressed in EGP piasters, quoted per 1 USDT.

## Funding lots

A funding is one purchase of USDT loaded into the distributor. It records:

| Field | Meaning |
| --- | --- |
| `id` | The funding lot id. |
| `egpPaidValue` | Total EGP paid including fees, in EGP piasters. |
| `usdtValue` | USDT received, in milli-USDT. |
| `createdAt` | When the lot was recorded. |

Funding lots are recorded with their EGP basis at record time. A mistaken funding lot can be removed by a guarded rollback that hard-deletes the lot when the remaining recorded USDT and EGP basis stay non-negative and recorded USDT stays at or above reserved USDT; WAC, recorded, free and available are derived, so they recompute on the next read. Order-consumption entries are not deletable: they represent delivered orders and deleting them would desync the treasury from the order/wallet state.

## WAC

```
WAC = Σ EGP paid ÷ Σ USDT received
```

Buying moves the WAC; spending removes quantity at the current WAC and leaves
the WAC unchanged. WAC is therefore a function of the funding lots only: an
order's consumption debits the USDT leg and never the rate. The remaining EGP
basis is the pro-rata share of the funding basis for the USDT still held, so a
full drain leaves exactly zero basis. Both parts are integers: USDT quantity in
milli-USDT and EGP paid in EGP piasters.

Worked example:

| Step | USDT | EGP paid | WAC (EGP/USDT) |
| --- | --- | --- | --- |
| Fund 500 USDT @ 50 EGP | 500 | 25,000 | 50 |
| Spend 200 USDT | 300 | 15,000 | 50 |
| Fund 1,000 USDT @ 55 EGP | 1,300 | 70,000 | 53.85 |

## Consumption

An order consumes USDT when it is delivered. The consumption is recorded once
per order and debits only the USDT quantity; the EGP basis stored on the row is
an informational pro-rata attribution, and the row records the live
(funding-derived) WAC. Spending never changes the WAC. A failed order consumes
nothing and its consumption is never written.

**Free (unregistered) USDT** is distributor balance above recorded USDT (`Σ funding USDT − Σ consumption USDT`); it is visible but not absorbed into recorded USDT.

## Per-product reserve

Each product has a reserve bucket in the product's currency (EGP). The balance is the sum of `RESERVE_IN` minus `RESERVE_RELEASE` movements; it is derived, never stored as a mutable number.

- The ceiling is an absolute amount. A null ceiling means `2 × the product's current cost`; an explicit amount overrides it. The ceiling is not a percentage and does not follow the funding WAC.
- At delivery, the order's confirmed reserve share is allocated to the bucket. The allocation is capped by the bucket's remaining room (`ceiling − balance`, at least zero) and by the treasury's liquidity headroom. The part that does not fit is recorded as `PROFIT_OVERFLOW`, stored on the order as `reserveOverflowValue`, and is not reserved.
- A negative reserve share releases from the bucket, capped at the balance. The reserve never goes negative.
- Allocation is idempotent per order: one `RESERVE_IN` or `RESERVE_RELEASE` and at most one `PROFIT_OVERFLOW` for a given order.
- A manual reserve is capped by the ceiling room and the liquidity headroom; a manual release is capped by the balance. The rejected part is reported, and no movement is written when the applied amount is zero.
- Availability for selling is `recorded USDT − coin backing − the sum of all bucket balances`. Bucket balances are set aside and are not sellable.
- Liquidity headroom is `max(0, recorded USDT − coin backing − the sum of all bucket balances)`. It is expressed in USDT; bucket amounts are in the product currency and are treated 1:1 with USDT for this cap.
- The treasury dashboard lists every product's balance, ceiling, headroom, and overflow, and allows a manual reserve or release. The product detail page shows the same panel plus the ceiling override; product events are listed in the back-office activity log ([back-office spec](../03-specs/02-back-office.md)).

## Rounding

- Everything is an integer; funding lots may be removed by the guarded rollback described above, while order-consumption entries are never deleted.
- One rounding point per derived value. Rates and COGS round half-up.
- WAC is rounded directly from the funding totals; the remaining basis is derived from the funding ratio and the USDT still held, so no consumption rounding can move WAC.
- Every order keeps its snapshot; every wallet's entries add up to its balance.

## Average coin funding cost

```
average coin funding cost = Σ deposit EGP value ÷ Σ coins issued
```

This is the EGP cost of the coins that have been issued. It is an admin accounting metric, separate from treasury WAC, and it does not drive pricing.

## Invariants

1. Recorded USDT is `Σ funding − Σ consumption`; the EGP basis is a derived view.
2. Every delivered order has a snapshot and one matching consumption.
3. No product's coin price is below its distributor cost.
4. WAC depends only on funding lots; an order consumption cannot change it.
5. Every reserve movement belongs to a product bucket; a delivered order has at most one reserve allocation per kind.
6. A reserve bucket balance is never negative.

## Links

- [06 Credits](24-credits.md)
- [07 Orders](25-orders.md)
- [03 Glossary](03-glossary.md)
- [04 Pricing and markup](22-pricing-markup.md#draft-and-published-price)
