# 14 — Coaching

`Docs / 03 Specs / Coaching`

Status: Planned (Phase 3).

## Scope

Verified experts list courses; players browse and enquire. No money moves through
the platform in v1.

## Expert onboarding

An expert must hold a live credential for the scope they want to teach. They
create a listing with a title, description, format, and a display price written
as text. A listing is scoped to exactly one role or one hero.

## Browsing

Players browse coaching by role or by hero from the taxonomy pages, and from a
coaching index. Each card shows the expert's profile, scope, and display price.

## Enquiry

A signed-in player sends an enquiry with a short message. The expert may accept
or decline. On acceptance the platform reveals the expert's self-set contact
method. Settlement happens off-platform.

## Rules

- A listing without a live credential cannot be published.
- Revoking the credential pauses the listing automatically.
- A paused listing is not discoverable, but existing enquiries remain readable.
- `priceDisplay` is text; the platform does not take payment and does not
  guarantee the price.

## Acceptance

- An unverified client cannot create a listing.
- A verified expert can publish within their scope only.
- Revoking the credential pauses the listing.
- An accepted enquiry reveals the expert's contact method to the requester only.
- Coaching appears on the hero/role taxonomy pages.
