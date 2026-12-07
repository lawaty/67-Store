# 10 — Cart

`Docs / 03 Specs / Cart`

Status: specified

## Scope

- One cart per client for one game; add products with quantity.
- One player and one payment at checkout.
- Quantity N becomes N orders.

## Model

Terms are defined in [Glossary](../01-domain/03-glossary.md).

- A checkout has one or more orders.
- An order belongs to at most one checkout.
- A payment belongs to exactly one checkout or exactly one order.
- A promo redemption belongs to exactly one checkout or exactly one order.
- An order keeps one product, one player, one price and one fulfilment outcome.

### Checkout record

A checkout stores its client, game, currency, final total, receipt token, payment deadline and accepted terms. Its status is `AWAITING_PAYMENT` until its single payment is confirmed, then `PAID`. The payment deadline closing does not change the checkout or its orders; both remain resumable.

## Storage

- Guest cart in a signed cookie (product ids + quantities only).
- Signed-in cart in `Cart`/`CartItem`.
- On login the guest cart merges into the account cart (quantities summed, capped) and the cookie is cleared.
- Quantities are 1–20 per product.

## Routes

| Route | Purpose |
| --- | --- |
| `/cart` | View and edit the cart. |
| `POST /api/cart/items` | Add a product and quantity. |
| `PATCH /api/cart/items/:productId` | Change a cart item's quantity. |
| `DELETE /api/cart/items/:productId` | Remove a cart item. |
| `GET /api/cart` | Read the current cart. |
| `POST /api/checkout` | Create a checkout with `items[]`. |
| `POST /api/checkout/cart` | Quote a cart, or confirm its total to create the checkout and start payment. |
| `/receipt/:token` | Checkout receipt showing every order's status. |
| `/order/:token` | Existing single-order status route; kept. |

## Checkout flow

- Cart rows are re-priced and re-validated at checkout.
- If the total changed the buyer sees the new total and must confirm before paying.
- An inactive product or a missing confirmed price blocks the whole checkout with a per-item reason (no partial checkout).
- Checkout writes the checkout, its orders and the promo redemption in one transaction; the provider call happens after the transaction commits, leaving a resumable awaiting-payment checkout on failure.

## Pricing

- Cart shows an estimate; checkout re-resolves the buyer's level, markup and confirmed per-level sell price.
- Each order snapshots its own pricing trace, sell-price partition, WAC/COGS and markup as orders do today.
- Quantity N creates N orders, each with its own token and snapshot.

## Promo

- One promo code per checkout, validated before any order exists and consumed once.
- A percentage applies per order; a fixed amount is allocated across the orders in proportion to price with the remainder on the last order, each order capped at price minus cost.
- If any item cannot take its share the checkout fails as a whole.

## Payment

- One payment for the whole checkout, in the chosen method's currency: EGP for `custom` (bank transfer) and `coins` for the wallet.
- The custom checkout handles bank/wallet transfer: the buyer transfers the total and submits the transaction reference; the platform verifies the reference through its own checkout and matches it to the checkout total. A successful match moves every order in the checkout to paid and fulfilment then runs per order.
- Coin payment debits the total once with the reference `coins:checkout:<id>` and marks all orders paid together.
- Only the platform's custom checkout (`custom`) and coins are live rails.

## Expiry and resume

An unpaid checkout's payment expires on the existing 60-minute window. Its orders stay awaiting payment and are resumed from the receipt page, as a single order is resumed today. Each order token remains valid.

## Refunds

- Refunds stay per order. A failed order is refunded from coins only when it was paid in coins; a card-paid failed order is made whole manually, as today.

## Back office

- Orders show their checkout; the order list filters by checkout.

## Acceptance

- A client can add a product, change quantity, and edit the cart.
- On login the guest cart merges into the account cart and the cookie is cleared.
- A price change shows the new total and requires confirmation before paying.
- Checkout creates one charge for the cart and N orders for quantity N.
- Fulfilment runs per order after the checkout payment is confirmed.
- The receipt shows each order's status.
- An unpaid checkout's payment expires after 60 minutes; its orders stay awaiting payment and remain resumable.

## Tests

- Domain unit, fake-container application, HTTP route, jsdom UI.
