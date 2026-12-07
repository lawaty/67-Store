# 05 — Payments

`Docs / 03 Specs / Payments`

Status: Building

## Scope

Storefront payment methods are `custom` (bank or wallet transfer handled by the platform) and `coins` (in-app coin balance). There is no third-party payment gateway.

Provider identity: the only payment provider adapter is the platform's own adapter, named `CUSTOM`. `COINS` is the wallet debit path. The payment-provider port remains the contract that the custom adapter implements.

No hosted provider hands card data to this app. Custom checkout collects a transfer reference submitted by the customer; coin payments debit the wallet.

## Provider port

The domain sees one interface, implemented per provider:

- `charge({ orderId, amount, currency, returnUrl })` — returns a provider reference and the next step for the customer.
- `verifyCallback(headers, rawBody)` — returns the provider reference, the paid amount, the currency, and the outcome, or a signature/verification error.

Adding a provider means adding an adapter, not editing ordering. The custom adapter is the only adapter behind this port; coins do not use an external provider.

## Custom checkout

The custom checkout is the platform's own payment path.

1. The customer chooses the custom method and receives the platform's bank or wallet transfer destination.
2. The customer transfers the amount and submits the transaction reference.
3. The platform matches the submitted reference against transactions ingested from the operators' devices.
4. A matched payment moves the payment to `PAID`; a mismatch or rejected match does not confirm payment.

The transaction ingestion and matching service is planned and is not part of this spec. Until it exists, matching is a manual/operator-assisted process and confirmation is recorded through the back office.

## Coins

Coin payments bypass external providers. A client wallet holds a balance in coins; paying with coins debits the wallet at checkout and writes a ledger entry. The coin's value is set by the coin index; see [04 Pricing and markup](../01-domain/22-pricing-markup.md#coin-index). The coin cost of an order is `ceil(USD sell price ÷ coin value)`, rounded up to whole coins. A coin payment with insufficient balance is rejected and the order stays unpaid.

## Gateway switches

Settings keys and defaults: `gateway:card:enabled` (on), `gateway:wallet:enabled` (on), `gateway:coins:enabled` (on), `fulfilment:enabled` (on).

Dashboard: `/management/settings` with method toggles; saved through `POST /api/admin/settings/gateways`, read through `GET` on the same path, both admin-cookie gated.

Effect (all toggles read per request):
- `gateway:card:enabled` and `gateway:wallet:enabled` gate the `custom` method. When both are off, the custom method is not offered and checkout rejects it.
- `gateway:coins:enabled` gates the coin method. When off, coins are not offered and checkout rejects them before any wallet debit.
- `fulfilment:enabled = false` stops automatic fulfilment: a paid order stays unfulfilled for manual handling.

## Money rules

- Amounts are integer milli units plus an ISO currency code. No floating point.
- USD is the source price. EGP is derived at the configured rate with the rate and its timestamp stored on the order.
- The amount charged is always recomputed server-side; a client-supplied amount is ignored.
- A confirmation that disagrees with the stored amount or currency never marks an order paid.

## States

```mermaid
stateDiagram-v2
    INITIATED --> PENDING
    PENDING --> PAID
    PENDING --> FAILED
    PENDING --> EXPIRED
    PAID --> REFUNDED
```

Only `PAID` releases the order to fulfilment, and `EXPIRED` is reached when the payment window closes without payment.

## Expiry

`POST /api/jobs/expire-payments` (manual/admin entry point, guarded by `x-jobs-secret`; the `expire-payments` worker runs it via the in-process tick) marks `PENDING` payments older than 60 minutes as `EXPIRED` and returns `{ expired }`. It returns 503 when `JOBS_SECRET` is unset and 401 on a bad secret. The order stays `AWAITING_PAYMENT`.

## Refunds

- A distributor failure is refunded through the same provider path where the provider supports it; otherwise the back office records a manual refund against the order.
- Refunds are manual at launch.
- The refund is recorded before the order becomes `REFUNDED`.

## Idempotency

Payment confirmation is idempotent. A duplicate confirmation for an already-recorded payment event returns success with no second state transition. A confirmation is applied only when the provider reference, amount, and currency match the stored payment.

## Fake rails

`/api/payments/fake/[reference]` and `/checkout/fake/[reference]` return 404 unless `PAYMENT_PROVIDER=fake`. The `fake_` reference prefix is internal and never displayed.

A staff-created manual order (source `MANUAL`) is paid from the client's wallet through the same coin path; staff never debit a payment provider, and provider confirmation applies only to storefront provider orders.

## Open

- Transaction ingestion and matching for custom checkout are planned.
- There is no automatic refund.
