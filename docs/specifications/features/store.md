# Store

`Docs / Specifications / Features / Store`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

Behavioral specification for buying a top-up through the store.

## Actors

- Client, as a guest or a registered player.
- Admin or operator, who may create and settle orders.

## Preconditions

- The product is available with a published price.
- The player id is valid for the distributor.
- The payment method is enabled.

## Main scenario

A client (guest or registered) browses top-ups, validates the player, adds to the cart, confirms the total, pays by bank or wallet transfer with a submitted reference, the platform matches it, every order in the checkout is paid and fulfilled per order, and the receipt shows each order's status.

## Alternative scenarios

- Price changed → a new total is shown and confirmation is required.
- Inactive product or missing published price → the whole checkout is blocked with a per-item reason.
- Reference mismatch → payment is not confirmed.
- Payment window closes → payment expires, orders stay awaiting payment and remain resumable.
- Distributor failure → the order fails and is refunded once.
- Promo applied → validated before the order exists, consumed once, never below cost.
- Admin-created order → settled through the custom checkout or recorded paid by the operator.

## Business rules

See [the store domain](../../domain/contexts/store.md) for the full business rules.

## Acceptance criteria

- A guest can buy a top-up end to end.
- A price change requires confirmation.
- An invalid player is rejected before payment.
- A promo applies once and never below cost.
- A failed order is refunded once.
- The receipt shows each order's status.
" docs/specifications/features/store.md