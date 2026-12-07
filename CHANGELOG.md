# Changelog

All notable changes to this project will be documented in this file.

The format follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html): a heading is `## [Unreleased]` for changes not yet released, or `## [MAJOR.MINOR.PATCH]` for a released version.

## [Unreleased]

## 2026-12-07 — Social platform documentation rework

Documentation restructured around the community product: seven social contexts,
the identity anchor, community domain and specs, the shop demoted to a commerce
section (20–25), specs renumbered, the one-time coin-switch runbook archived,
and Paymob/crypto removed from code and docs in favour of the custom checkout.

- 4FuN rebrand: new default brand, original SVG marks, cyan/magenta/gold palette, playful display font, and the Standalone 4FuN City world at `/world`: full-screen isometric map, CC0 KayKit characters, MLBB news and diamond seller conversation, fake in-world checkout, collision-aware movement, training-dummy attacks, dash trails, a minimap, cooldown skill bar, active-players panel, rebindable controls, and a mobile landscape joystick. The ordinary `/` storefront is unchanged and unlinked. The second site runs as PM2 `moba-4fun` on port 3102 against its own `fourfun` database.
- Product EGP prices — storefront and admin — use the treasury WAC only, derived from the confirmed USD sell price and rounded up to a whole EGP; with no WAC the storefront hides the catalogue and product pages and their direct URLs return 404, and the admin pricing view reports unavailable pricing.
- Customer-facing prices now show the charged amount; the milli-unit display conversion was dividing by 100 instead of 1000.
- Management tables share a `DataTable` with client-side search, sorting, filters, optional pagination, and mobile cards.
- The product detail page has a unified activity log (availability, orders, reserve movements, ceiling, pricing, cost); reserve movements moved there from the reserve card. Added `npm run stop`.
- Specified a cart with one payment per checkout and one order per item.
- Confirmed sell prices per (product × level) with a stored cost/reserve/profit partition charged at checkout; product sell-price tuner and catalogue-wide «تسعير الكل حسب التوصية», with dashboard and product cost charts sharing `src/frontend/charts`.
- Added manual orders: staff can create unpaid `MANUAL` orders for registered clients from the management orders page and complete guided state actions, including wallet payment confirmation.
- Added sky blue as a second accent colour — a brighter --sky plus a new --sky-strong token — carried by the top strip, hero glow, focus states, selection, and informational badges.
- Re-denominated the coin to 1 cent (0.01 USDT) at index 1.0; product coin prices are now 100x and the USD deposit rate is 1 minor per coin.
- Split customer coin deposits into their own `/management/coins` page; the treasury page now shows only the funding form and one merged treasury funding/consumption log.
- Unified clients and moved pricing to activity-based markup (base/VIP curve/override) with admin curve/override controls and a domain-selectable dashboard trend.
- Replaced the coin regime with a capped chained coin index driven by provider cost changes; coin funding cost is now an accounting metric, and orders snapshot the coin value used.
- Added per-product pricing formulas and a traced quote pipeline with a USDT-drop guard; the guard funds a treasury reserve that reduces sellable USDT.
- Reworked the management financial views around a shared visualization grammar: reconciliation bridge, recorded partition, rate ladder, index move bar and product buyability partition, backed by a shared frontend formatter.
- Added a P2P min/average/max strip, a compact sidebar balance partition and the desktop theme switch; removed the coverage display and improved dark-theme contrast and Arabic text spacing.
- Moved WAC into the settlement card, compacted the coin metrics into one card, removed the P2P legend and market-spread comparison, and changed the trend chart to live-cost min/average/max curves, WAC and profit.
- Rewrote the P2P strip as one bar with min/average/max across all ads and hover tooltips, and simplified the dashboard cost card to a single WAC value and market-vs-WAC spread.
- Refactored the USDT state model: total is the live distributor balance (recorded + free), free is total − recorded, and available (recorded − reserved) determines sellable coins and product buyability; pending funding is a process state outside the balance breakdown.
- Funding lots now record only EGP paid and USDT received, and pending funding was removed.
- Dashboard combines the trend chart, performance (orders/coins/profit) and per-client projections under one 7/30/90-day period with pricing popups on the dashboard; P2P observations accumulate by UTC day, the range aggregates a configurable window (default 1 day) with a configurable sync interval (default 300s, minimum 60s), and the P2P card shows the range without an offer count.
- P2P history is hourly with an hours-based aggregation window (default 24h), and the current live point is plotted immediately; `Setting.value` moved to `LONGTEXT` to hold the hourly history.
- Moved the dashboard 7/30/90 control into a shared header above the chart and performance cards, and standardised the management term on WAC.
- Funding lots prefill free USDT and its live Binance max EGP value, reject amounts above free USDT, and funding rows can be rolled back only when recorded USDT, EGP basis and reserved-coin guards pass.
- Management cost-change chip now shows the absolute change in cents beside the percentage, with the comparison basis (raw provider cost vs rounded cents) explained in a tooltip; admin products list/history return a single `change` object.
- Added per-product reserve buckets with a 2× cost ceiling, overflow-to-profit, manual reserve/release, and a 90-day P2P history in the shared tracking table.
- Added leased background workers with run history, tracking-window retention, and a management workers page.
- Added account identity editing (username and avatar) from the account dashboard.
