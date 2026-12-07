# 20 — Commerce

`Docs / 01 Domain / Commerce`

Status: Working.

The shop is one section of the platform (`/top-up`), not the product. This page
anchors the commerce capability and points at its documents; it does not restate
them.

## What the shop does

A client — with an account or as a guest — buys a top-up (diamonds or a pass) for
an MLBB player. The platform charges in EGP through its own checkout, or in
wallet coins, places the order with the distributor, and tracks fulfilment.

## Contexts

Catalogue, cart, checkout, ordering, payments, fulfilment, promos, wallet,
treasury, and the shared accounts context.

## Money flow

Distributor price in USD → sell price in EGP (cost + reserve + profit) → order
snapshot → treasury consumption at WAC → fulfilment. Details:

- [21 Distributors](21-distributors.md) — who supplies top-ups.
- [22 Pricing and markup](22-pricing-markup.md) — how sell prices are resolved.
- [23 Treasury](23-treasury.md) — the USDT basis behind coin sales.
- [24 Credits](24-credits.md) — coins, wallets, deposits, coverage.
- [25 Orders](25-orders.md) — the order aggregate and its financial snapshot.

## Payment

The only payment providers are the platform's own `custom` checkout (bank or
wallet transfer, verified by matching the submitted reference against ingested
transactions) and wallet `coins`. There is no third-party gateway and no crypto.
See the payments spec under `docs/03-specs/`.

## Out of scope

The community and coaching are platform features, not shop features. Their
documents live in the community range (10–16) and in the specs.
