# 04 — Pricing and markup

`Docs / 01 Domain / Pricing and markup`

> The shop is one section of the platform (see [01 Overview](01-overview.md)).
> This document defines the shop's capability: how sell prices are resolved.

Status: defined

## Pricing rules

Pricing rules are stored per game under `pricing-rules:<game>` (default game `mlbb`). They define a reserve formula and a profit-margin formula for each level. A formula is `basePercent + slopePerUnit × cost`; percents use a 10,000 scale (500 = 5%), the slope is percent per 1 USD of cost, and the result is clamped to 0–100,000. Costs and band bounds are integer milli-USD.

A rule set has a default formula set and ordered cost bands. The default reserve is 5% with no slope; its level margins are empty. A cost band has a name, a `minCostValue`, an optional `maxCostValue` (null = unbounded), a reserve formula, and per-level margin formulas. Bands must not overlap, must be sorted by minimum cost, and only the last band may be unbounded.

The first band whose range contains the product's current cost supplies the reserve and any level margin it defines. A missing level margin falls back to the default rule's margin, then to the level's current percent as a constant. A missing reserve falls back to the default reserve. The selected band id is shown with the draft.

## Draft and published price

Each product × level has a draft price and a published price.

- The draft is recomputed on read from the current cost and the game's pricing rules. It is the recommendation shown in the back office and never changes a customer-facing price.
- The published price is an explicit `ProductSellPrice` row. It stores the reserve and profit percentages the admin confirmed and is recomputed from the current cost when read or charged.
- Only an explicit publish writes published rows: `saveProductSellPrices` for one product or `priceAllProducts` for the catalogue. Changing rules or cost publishes nothing.
- Storefront and checkout read published rows only. A product without a published row for the buyer's level is not purchasable.

The product page shows the draft, the published rows, and their difference.

### Draft computation

For each level, the draft resolves the reserve and margin formulas, evaluates each with the current cost, and builds the partition with `sellPriceAmounts`. The reserve amount is `cost × reservePercent / 10,000`, rounded to the currency's cent; the profit is the marked-up price above cost; the price is `cost + reserve + profit`.

The guard-reserve formula (5% base plus a pass-through share of the market-minus-WAC gap) does not participate in the draft. The level's current percent remains the margin fallback when the rules define no margin for that level.

### Display rate

The dashboard's product pricing view converts USDT to EGP at WAC — the EGP the
store actually paid per USDT — so the EGP figure tracks cost rather than the
current quote. It never uses the P2P quote or the configured rate. With no WAC
(no USDT held or snapshot unavailable) it cannot generate an EGP price and the
page reports that pricing data is unavailable.

Storefront product prices use the treasury WAC only, never the P2P quote or the
configured rate: derived from the product's confirmed USD sell price and rounded
up to a whole EGP, so the displayed price has no fractional part. With no WAC
(no USDT held or snapshot unavailable) no product is listed and a product/method
URL returns 404.

### Published prices

A published row stores the reserve and profit percentages, not the amounts. Reading or charging a published price recomputes the amounts from the current cost, so a cost change is reflected in the next order while the row keeps its confirmed percentages. Checkout charges the recomputed price and snapshots the amounts. A missing row for the buyer's level blocks the purchase.

## Coin index

The [coin index](03-glossary.md#coin-index) is a dimensionless multiplier that tracks distributor product costs. It starts at `1.0`.

On each successful catalogue sync:

1. For every active product with a previous indexed cost, compute `current cost ÷ previous cost`.
2. Average those ratios with equal weight.
3. Clamp the average move to the configured cap, `coin:index_cap_percent` (default `500`, or 5%).
4. Multiply the index by the clamped ratio.

New products have no previous cost and are skipped on their first appearance. Inactive or delisted products are excluded. The index reads only distributor USD costs; it does not read EGP, the treasury WAC, or the USDT funding rate.

**Coin value** is `index` USD cents. At index `1.0`, one coin is worth 1 cent (0.01 USDT). Product prices are USD milli; treasury quantities are milli-USDT (1 cent = 10 milli-USDT). Both are milli, but they are different currencies, so they are not interchangeable.

The index stabilises the price level, not every product's relative price. A uniform distributor cost change leaves coin prices unchanged up to whole-coin rounding. A change in one product's cost still moves that product's coin price.

## Price partition

A price is `cost + reserve + profit`. The draft derives the percentages from the rules; a published row derives them from its stored percentages. Both use the same amount derivation: the profit is the marked-up price above cost, the reserve is the cost times the reserve percentage rounded to the currency's cent, and the price is their sum. Checkout recomputes the partition server-side and ignores client values.

The price guard compares the live distributor cost with the synced cost and blocks or flags a stale order; it does not change the partition.

## Order snapshot

At placement the order records the level, markup percent, coins consumed, coin value, pricing trace, and the confirmed partition (reserve share, profit share). Delivery records the reserve overflow after the bucket allocation. Later rule, cost, or price changes do not alter an existing order.

## Catalogue cost tracking

Catalogue cost is sampled every 15 minutes into 6-hour windows (4 per day). Each window stores per-product min, average, max and current cost, retained for 90 days. The samples live in a shared tracking table (also used for P2P USDT history). The product detail cost chart and the P2P chart share the same window-series framework and chart design. Sampling records observed distributor cost only; confirmed sell prices remain separate and change only by explicit manual confirmation.

## Admin

The pricing-rules page edits the default rule, the cost bands, and the per-level margin formulas. The product page shows the draft, the published rows, and their difference; the admin can edit and publish per level, or publish all products from the current draft. The base-markup/VIP controls remain the source of the level-percent fallback; they do not override a configured rule margin.