# Surfaces

`Docs / Specifications / Features / Surfaces`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

Behavioral specification for the platform's surfaces: the web app, the back
office, and the planned mobile app.

## Web app

### Purpose

The platform's surface. The community is the core; the store (at `/top-up`) and
AI tools are subsystems under it; Coaching is a subsystem under the community; it provides tutoring and the team's standard guides.

### Audience

- Guests, who browse, buy top-ups, and may contribute anonymously (marked
  unverified); they cannot hold a profile or a verified claim; preferences are
  kept in the browser.
- Signed-in clients, who get the community and all its features under it through
  one account.
- The M4F team, who write the standard guides in their own section, separate
  from the global feed.
- Admins, who use a separate admin area with its own sign-in.

### Areas

- Community: the feed, profiles, posts, coaching.
- Store: the top-up shop at `/top-up`: browsing, the cart, checkout, order and
  receipt pages.
- Account: sign-in, registration, the profile, orders.
- Legal: privacy, terms, refund policy, delivery, contact.
- World: an optional 3D client.

### Language and layout

Arabic-first RTL with English, and one brand shell across the whole community.

### Behavior

- Both guests and registered clients get the feed on the home page; the platform
  recommends full registration.
- The store is reached at `/top-up`, never as the home page.
- A purchase validates the player before payment.
- Pages render a loading skeleton and never block on optional integrations.
- A hidden or suspended client sees a clear, non-leaking error.

### Acceptance criteria

- A guest can buy a top-up end to end.
- A signed-in client sees the feed on the home page.
- The store is reached from navigation, not as the landing page.
- Arabic and English render the same information.
- The custom checkout is the only payment method.

## Back office

### Purpose

The platform's admin area. One admin platform role, one shared password.

### Access

- Entry is a single shared password.
- An admin session lasts 8 hours; every page and action is guarded.
- Management pages are not indexed by search engines and are not linked from the
  storefront.

### Areas

- Dashboard: financial overview, trend, activity.
- Workers: background jobs.
- Treasury: funding, movements, reserves.
- Users: accounts, markup overrides.
- Orders: order list and actions.
- Products: catalogue, sell prices, reserves.
- Pricing rules: draft price rules.
- Promos: promo codes.
- Settings: gateway and fulfilment toggles.

### Admin queues

- Moderation queue: open reports with target preview, reporter count, reason and
  age; actions dismiss, hide, remove, suspend.
- Verification review: queues for verified-player claims, verified-account
  grants, and expert credentials per role or hero; grant or reject with a stated
  reason.
- Taxonomy: create, read, update and delete for roles, heroes and interests;
  heroes are soft-deactivated; slugs are immutable.
- Expert credentials: grants per role or hero and revocation; M4F team members
  chosen by admins from the highest-level verified experts.

### Acceptance criteria

- An admin session lasts 8 hours and guards every page and action.
- Management pages are not indexed and not linked from the storefront.
- Each admin queue exposes the described actions.

## Mobile app

### Purpose

A mobile app for Android and iOS is a planned surface for Moba 4FuN (M4F). It
will present the community and its features: the feed, profiles, notifications,
and the store.

### Status note

Nothing is decided yet: scope, technology and release timing are open.
