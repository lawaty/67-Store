# 06 — Back Office

`Docs / 03 Specs / Back Office`

Status: in progress

## Scope

Admin behaviour of the back office at `/management`. One shared password, no
roles. Customer-facing behaviour is specified in
[01 Web App](01-web-app.md).

## Access

- Entry at `/management/login`: one shared password from `ADMIN_PASSWORD`.
- Session cookie `admin_session` holds an HMAC-SHA256 of `admin-session` keyed
  by the password; 8-hour max age, httpOnly, sameSite lax, secure in
  production.
- `requireAdmin` guards every page and server action; unauthenticated requests
  redirect to `/management/login`.
- All management pages carry `noindex,nofollow`.
- No link from the storefront.

## Navigation

```mermaid
flowchart TD
  Sidebar --> Dashboard["Dashboard (/management)"]
  Sidebar --> Treasury["Treasury 'عمليات الخزينة' (/management/treasury)"]
  Sidebar --> Coins["Coin deposits 'عمليات شراء العملات' (/management/coins)"]
  Sidebar --> Users["Users (/management/users)"]
  Sidebar --> Orders["Orders (/management/orders)"]
  Sidebar --> Products["Products (/management/products)"]
  Sidebar --> Promos["Promos (/management/promos)"]
  Sidebar --> Settings["Settings 'الإعدادات' (/management/settings)"]
```

The sidebar carries a compact partition of recorded USDT into reserved and available,
plus the theme switch. The mobile topbar carries the same switch.

## Forms

Data-entry and management forms are hidden by default and opened in an edit modal, implemented with the shared `FormModal` ([`src/app/form-modal.tsx`](../../src/app/form-modal.tsx)): a trigger button plus a native `<dialog>`, one component and one pattern. Filters/search, one-click actions, per-row actions, and page-purpose forms stay inline; a page-purpose form is the form that is the page: management and account sign-in, registration, checkout, and the fund-wallet quote. The same pattern applies to storefront account edit forms (fund wallet, new profile), which open as modals.

Management data tables use the shared `DataTable` ([`src/app/management/data-table.tsx`](../../src/app/management/data-table.tsx)): client-side search, sorting, and filters (no request per interaction), optional pagination, a one-line toolbar, and a mobile card renderer. The orders and users lists keep server-side pagination and use the table for the loaded page.

## Views

### Dashboard (`/management`)

A financial overview. Top section is two columns: settlement/balance (bridge, partition, WAC, funding link) and a stack of P2P offers + compact coin metrics (index, value, reserved coins, available coins). Empty and error states are explicit: an unavailable live balance shows the recorded side rather than zero, and negative available USDT renders as an overdraft. Treasury quantities (recorded/free/available/reserved, WAC basis inputs and the live balance) are shown in milli-USDT. Below is one combined section: the trend chart together with performance and projections. The chart and performance share a selectable 7/14/30-day trend window (default 30, see [Glossary](../01-domain/03-glossary.md)) chosen with header chips; the window end stays anchored while the width changes. The owner moves the window by dragging the chart (or arrow keys) in whole-day steps across up to 90 days of retained history; it stops at the oldest retained day and at today and never enters the future. The header shows the window dates and a jump-to-latest control. Performance totals (orders, coins sold, profit) are for the current window. Projections remain fixed 7- and 30-day expectations per client (current 30-day coins, current markup, and expected markup and profit after 7 and 30 days). The chart keeps a domain dropdown (live USDT cost with 3-hour min/average/max curves, USDT WAC, profit), one panel at a time. The filters (domain dropdown, profit mode, 7/14/30 width chips, latest) sit in the section header toolbar. When the profit domain is selected, the chart has a profit daily/cumulative toggle (يومي/تراكمي). An empty active domain keeps the axes and grid and shows an in-plot no-data note. The P2P card shows the aggregated range without an offer count and carries the P2P settings dialog for the aggregation window and sync interval. An activity feed shows recent orders, users, deposits, fundings and alerts with links, and recent funding, deposit and price-change history is visible from the dashboard. Includes the unfulfillable count and balance warnings. On P2P outage the dashboard renders an unavailable state and never crashes. The live-cost legend is always visible (max → avg → min, clickable to show/hide; hidden curves dim, the y-domain recomputes from visible curves, and the tooltip omits hidden rows). The dashboard trend chart and the product cost chart use the shared chart component in `src/frontend/charts`.

Data comes from `/api/admin/dashboard` (`AdminDashboardDto`). For metric and rule definitions see [05 Treasury](../01-domain/23-treasury.md) and [06 Credits](../01-domain/24-credits.md). For P2P provider design see [03 P2P Rate Integration](../02-architecture/04-p2p-rate-integration.md).

**Visualization grammar.** A stacked partition bar is used only for disjoint parts of one total on the same basis, such as `recorded = reserved + available`. A balance bridge is used for the signed path from recorded to live, not for overlapping balances, and sums as `recorded + free (حر / غير المسجل) = total treasury`. A P2P strip shows min/average/max offers on one graded EGP-per-USDT axis that starts slightly before the minimum and ends slightly after the maximum; WAC is a single value, not a bar. A move bar shows the last index move inside its per-sync cap; the cap is never drawn as an index level. Coins outstanding and available coins are shown as two values, not stacked. On trend charts the x axis draws a light gridline at each day start and labels every third day; times of day appear only in the tooltip. The y axis uses a proportional pad `pad = (max - min) / 6` over the visible curves (data spans 75% of the plot height); a flat line uses a one-unit fallback. The exact padded min/max are drawn as axis grades and interior nice grades fill between them. Legend items (max, avg, min) toggle that curve's visibility; hidden curves dim in the legend, the y domain tightens to visible curves, and the tooltip omits hidden rows. Every graphic has an Arabic text alternative, uses the shared frontend formatter, and uses the existing CSS colour tokens so dark mode and RTL work without a second palette. The shared primitives live in `src/frontend/viz/`; the formatter lives in `src/frontend/format.ts`.

### Workers (`/management/workers`, `/management/workers/[key]`)

Background work is app-owned. The list shows each worker's status, last run, next run, duration and last error. The detail view shows run history and technical logs for the latest run. Per-worker settings (interval and enabled state, and per-series window, sample and retention when present) are edited in an edit modal. The server runs the tick in-process from `src/instrumentation.ts` (every `WORKERS_TICK_INTERVAL_MS`, default 60000; `POST /api/jobs/tick` remains for manual calls); the app claims a database lease, runs due workers sequentially, and records `Worker`, `WorkerRun` and `WorkerLog` rows. Existing per-job endpoints remain manual/admin entry points.

Writes: catalogue sync runs on the configured interval.

### Customer coin deposits (`/management/coins`)

A customer's purchase of coins against a cash payment; not treasury funding. Operations page: the header (`عمليات شراء العملات`) carries a compact purchase dialog, and below it one operations table, newest first (date, reference, client, amount paid, price, coins, EGP value, WAC), with the same rows as cards on mobile and `مفيش عمليات شراء` when empty. The dialog takes client id, currency and amount in major units; the only currencies are EGP and USDT, stored as `USD` because the currency code is three letters. Entry is manual and deposits are recorded manually; the custom checkout handles customer payments. Submitting `recordDeposit` converts the amount to milli units and redirects back to this page with `?ok=deposit` or `?error=deposit`.

Writes: record deposit. See [07 Treasury and credits](23-treasury-and-credits.md) for behaviour and [06 Credits](../01-domain/24-credits.md) for definitions. Reporting metrics live on the dashboard.

### Treasury operations (`/management/treasury`)

Operations only: funding and one merged treasury movement. Funding is recorded in an edit modal with two fields: total EGP paid including fees and USDT received. The log merges funding credits and order-consumption debits sorted newest first (date, type, reference, USDT in, USDT out, EGP, WAC, action). Funding rows have a guarded rollback that hard-deletes the lot and recomputes WAC/recorded/free/available on the next read; the guard refuses when removing the lot would make recorded USDT or the EGP basis negative, or would leave recorded USDT below reserved USDT. Order-consumption rows are not directly deletable: they represent delivered orders and deleting them would desync the treasury from the order/wallet state.

The treasury page shows the per-product reserve table (product, balance, ceiling, headroom, overflow) with a manual reserve/release action per product; available USDT is recorded USDT minus coin backing minus the sum of all bucket balances. Each product's reserve also appears on its product page.

Writes: record funding, guarded funding rollback. See [07 Treasury and credits](23-treasury-and-credits.md) for behaviour and [05 Treasury](../01-domain/23-treasury.md) for definitions. Reporting metrics live on the dashboard.

### Users (`/management/users`, `/management/users/[id]`)

Shows: accounts with email and coin balance, paginated (20 per page). Per-user
page: current balance, the last 20 wallet entries, 30-day consumption, the
displayed markup (the fallback; the draft uses a configured rule margin
first) and next breakpoint. Coin balance adjustment and the per-client markup
override are edited in edit modals.
Writes: wallet credit or debit by amount with a required reason, and per-client
markup override; a debit that would make the balance negative is refused. See
[Pricing and markup](../01-domain/22-pricing-markup.md).

### Orders (`/management/orders`)

Shows: orders with a source badge on each row; paginated (50 per page). Discount and
cost columns appear when present. Filters (status, source, date range from/to, and search across token, player user id and server id) are set in an edit modal.
Writes: create a manual order (source `MANUAL`) for a registered client at the catalogue price, created unpaid in `AWAITING_PAYMENT`; guided actions limited to legal transitions for all orders: `AWAITING_PAYMENT` → confirm payment (`MANUAL` only) or mark expired; `PAID` → fulfil now; `FULFILLING` → sync status; `FAILED` → refund coins; terminal states → none. No free-form status writes.

### Products (`/management/products`, `/management/products/[id]`)

Shows: read-only catalogue with cost (USD), active state and last sync time; totals, active/inactive counts, oldest and newest sync, and a buyability partition of buyable, active-but-blocked and inactive products. Buyability is based on recorded USDT − coin backing − the sum of all reserve bucket balances. The catalogue carries a «تسعير الكل حسب التوصية» action that confirms every product and level at the current recommendation, and a «مزامنة الكتالوج الآن» action that triggers catalogue reconciliation.

The product detail page shows the cost chart (using the shared chart component from `src/frontend/charts`), the draft price (computed from pricing rules), the published rows, and their difference; publishing writes `ProductSellPrice` rows and is the only way a customer-facing price changes. It also has a compact reserve card with balance, ceiling (default 2× current cost), headroom, overflow, an inline edit-ceiling modal trigger, manual reserve/release, and a reset-to-default action. At the bottom of the page, a unified filterable activity log (`سجل النشاط`) merges availability flips, paid and delivered orders (with order id), reserve movements, ceiling set/reset, price publishes, and cost changes; it is backed by the `ProductActivity` table plus read-time merges of orders, reserve movements, and cost history. The sell-price section per level shows cost, reserve and profit each once with their USDT and EGP amounts and their share of the sell price, above the reserve and profit sliders, with the sell price at the bottom. Sell price and pricing edits open in edit modals.

Writes: confirm recommended sell prices per level (and catalogue-wide), and trigger catalogue sync. Active state is owned by the catalogue sync, which is why there is no manual toggle. For sell-price and partition rules see [Pricing and markup](../01-domain/22-pricing-markup.md#draft-and-published-price).

### Pricing rules (/management/pricing-rules)

Edits the game's pricing rules: the default reserve and per-level margin formulas, and the cost bands (name, minimum cost, optional maximum cost, reserve, per-level margins). A formula is `base + slope × cost`; the editor labels show percent and percent per 1 USD. Saving replaces the game's rules and does not publish prices. Band ranges must not overlap, must be sorted by minimum cost, and only the last band may be unbounded. The product page's draft is computed from these rules; the storefront keeps using published prices until the admin publishes.

### Promo codes (`/management/promos`)

Create, list, activate/deactivate. Create opens in an edit modal. Fields: code (normalized,
non-empty), kind (percentage or fixed amount), value (percent 1–100, or a
fixed amount entered in EGP and stored in USD at the current rate), usage
cap (optional), expiry date (optional). Validation errors: empty code,
invalid kind, invalid percent/amount, non-positive usage cap, invalid date,
duplicate code.

Promo-code redemption rules (validation before order creation, consumption at
creation, discount floor at distributor cost) are specified in
[01 Web App](01-web-app.md); not repeated here.

### Settings (`/management/settings`)

Payment gateway and automatic fulfilment toggles. The gateway form is edited in an edit modal with a read-only summary shown on the page.

### Achievements (`/management/achievements`)

Managed achievements with create and edit in edit modals. Fields: title, optional description, type, target, sort order and active state. Writes: create, update and delete achievements.



### Pricing controls (dashboard popups)

The pricing-rules page is the primary control for the draft. The dashboard (`/management`) carries small popups for pricing controls: base markup and the VIP curve sit in the pricing/performance controls, and the coin-index change limit (`coinIndexCapPercent`) sits in the coins card. The base markup/VIP curve remain the source of the level-percent fallback; they do not override a configured rule margin. Per-client markup overrides do not override a configured rule margin in the draft. The P2P card carries its own settings dialog for the aggregation window (hours, 1-720, default 24) and the sync interval (fixed at 10,800 seconds, i.e. 3 hours); P2P history is hourly with 90-day retention and the current hour is a point immediately; see [03 P2P Rate Integration](../02-architecture/04-p2p-rate-integration.md). The manual P2P override and USD→EGP rate remain available through `/api/admin/settings`. The index itself is computed by the catalogue sync. Per-client overrides are managed on the user detail page. See [Pricing and markup](../01-domain/22-pricing-markup.md#coin-index).

## Moderation queue

Open reports with target preview, reporter count, reason and age. Actions:
dismiss, hide, remove, suspend. Every action writes an immutable moderation row.
See [12 Moderation](12-moderation.md).

## Verification review

Queues for verified-player claims (name-code evidence), verified-account grants,
and expert credentials per role or hero. Grant or reject with a stated reason;
revocation pauses coaching listings in that scope.

## Taxonomy

CRUD for roles, heroes and interests. Heroes are soft-deactivated, never deleted;
slugs are immutable.

## Coaching

Course listings, paused listings, and enquiries, including auto-pause when an
expert credential is revoked.
