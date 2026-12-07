# 15 — Coaching

`Docs / 01 Domain / Coaching`

Status: Decided (model) · Planned (services, Phase 3).

The coaching context lets verified experts list courses and lets players contact
them. In v1 it is a classifieds board with verified sellers: no money moves
through the platform.

## Records

| Record | Fields | Notes |
| --- | --- | --- |
| Course listing | id, `expertClientId`, scope (role or hero), title, description, format, `priceDisplay`, status (draft / published / paused), timestamps | `priceDisplay` is text, not money |
| Course enquiry | id, listing id, `requesterClientId`, message, status (new / accepted / declined), timestamps | short threaded replies |

## Rules

- A listing requires a live expert credential for its scope.
- Revoking the credential pauses the listing automatically. This link is the
  integrity spine of the marketplace; it is not optional.
- `priceDisplay` is free text ("200 EGP / session"). The platform does not take
  payment and does not guarantee the price.
- On an accepted enquiry, the platform reveals the expert's self-set contact
  method. Settlement happens off-platform.

## Invariants

- A listing is scoped to exactly one role or one hero.
- An expert cannot list outside a scope they are verified for.
- Paused and revoked listings remain readable to their existing enquiries but
  are not discoverable.

## Published language

`listCoaches({ role | hero })`, `createListing(...)`, `publish(...)`,
`pause(...)`, `enquire(...)`, `respond(...)`, and read-only `CoachView`.

## Dependencies

`verification` (the credential gate) and `profiles` (the expert's persona).

## Out of scope

Payments, scheduling, video calls, ratings and refunds. Phase 4 may add
closed-loop coin payments, which reuses the shop's wallet and treasury; that
decision is recorded, not built.
