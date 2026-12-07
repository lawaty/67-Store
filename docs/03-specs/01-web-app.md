# 01 — Web App

`Docs / 03 Specs / Web App`

Status: Building.

## Scope

The web app is the platform's surface: the community is primary, and the shop is
one section at `/top-up`. Mobile apps are not committed.

## Surfaces

| Area | Routes | Purpose |
| --- | --- | --- |
| Community | `/`, `/feed`, `/u/[handle]`, `/post/[id]`, `/coaching` | profiles, feed, posts, coaching |
| Shop | `/top-up`, `/mlbb/[product]/[method]`, `/cart`, `/order/[token]`, `/receipt/[token]` | top-up purchase |
| Account | `/account/*` | sign-in, register, profile, orders |
| Legal | `/privacy`, `/terms`, `/refund-policy`, `/delivery`, `/cookies`, `/contact` | policies |
| World | `/world` | optional 3D client |

## Audience

- **Guests** browse and buy from the shop; they cannot post, follow, or hold a
  profile.
- **Signed-in clients** get the community and the shop through one account.
- **Admins** use `/management` with a separate admin cookie.

## Language and layout

Arabic-first RTL with English, Cairo font, and one brand shell across the
community and the shop.

## Payment

The only methods are the platform's `custom` checkout (bank or wallet transfer,
reference matching) and wallet `coins`. No third-party gateway, no crypto.

## Behaviour

- Logged-in `/` is the feed; logged-out `/` explains the community.
- The shop is reached at `/top-up`, never as the home page.
- A purchase validates the player before payment.
- Pages render a loading skeleton and never block on optional integrations.
- A hidden or suspended client sees a clear, non-leaking error.

## Acceptance

- A guest can buy a top-up end to end.
- A signed-in client sees the feed at `/`.
- The shop is one navigation item, not the landing page.
- Arabic and English render the same information.
- Only the custom checkout and wallet coins are offered.
