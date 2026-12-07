# 06 — Money unit

`Docs / 02 Architecture / Money unit`

Status: decided — milli, 2026-11-13

## Why this matters

A single money precision keeps amounts unambiguous across the domain, storage, and API contracts. Without one unit, conversions drift and the same amount can be read with different meanings.

## Decision

`Money` is `{ value, currency }`; `value` is an integer in milli units, 1/1000 of the currency's major unit. No other money precision exists in code, storage, or API contracts.

Field names do not encode the unit; the type and this page do. `MoneyDto` is `{ value, currency }` too.

Scale:
- USD, EGP, SAR, and AED have 1000 milli per unit and 10 milli per cent.
- JOD has 1000 milli per unit and 1 milli per fils, so JOD needs no scaling from its ISO minor.

Milli-USDT keeps its meaning (1 USDT = 1000 milli-USDT). The system assumes 1 USD = 1 USDT for coin value; the milli-USD to milli-USDT conversion is therefore an identity and stays a named helper so the assumption is visible.

## Where ISO minor survives

ISO minor survives only at external edges and presentation: bank transfers and receipts report EGP; Binance P2P publishes EGP prices; display formatting converts milli to ISO minor and rounds. Rounding to the currency's ISO minor is a presentation/edge concern, never a storage concern.

Price granularity is a pricing rule, not a unit rule: the pricing chain still rounds a computed price up to the next ISO minor, so recommended and confirmed prices are multiples of 10 milli and a charged amount is a whole ISO minor. Removing that rule is a separate pricing decision, not part of this one.

## Consequences

Stored values are migrated once per currency: `value * 10^(3 - exponent)`.

Storage columns carry unit-free names ending in `Value` (`costValue`, `priceValue`, `amountValue`, `reserveValue`, `profitValue`, `wacEgpValue`); do not introduce `*Minor`/`*Milli` names. Where a table stores two precisions of the same amount (`Product.costValue` and `Product.amountValue`), they collapse into one column.

Money columns that grow with volume are `BigInt`; product-level amounts stay `Int`.
