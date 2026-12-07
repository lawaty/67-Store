# 01 — Web App

`Docs / 03 Specs / Web App`

Status: in progress

## Scope

The storefront that sells Mobile Legends: Bang Bang topups. Clients buy topups
for their own or others’ game accounts and share the same storefront and account.
A client may register an account that keeps its order history and saved
preferences; a client can still check out as a guest. One game at launch; other
games are added by enabling another catalogue line, not by new code. Delivery
goes through the distributor. Stack and deployment:
[02 Architecture / Overview](../02-architecture/01-overview.md).

## Language and direction

Arabic is the site's language and the document carries `lang="ar"` with
`dir="rtl"`. Navigation, tables and layout read right to left; amounts stay
left to right so digits and currency codes read correctly. Interface copy is
Arabic. The interface ships its own Arabic typeface, Cairo,
with Noto Sans Arabic as its fallback, so text renders the same on every machine
instead of falling back to a system font.

## Non-goals

- Games other than MLBB.
- Mobile apps.
- Email notifications.
- Multiple admin roles.

## Model

- `Client` — a buyer. Every order names one.
- `Client account` — a registered client: credentials, saved preferences and order history. A `Client` has at most one.
- `Gaming profile` — a saved player identity on an account: label, user id, server id and the verified in-game name returned by the distributor.
- `Wallet` — a client's FuN Coins balance, with an entry per movement.
- `Product` — a catalogue denomination with its distributor id, name and USD cost.
- The Order aggregate, its fields and its financial snapshot are defined in [07 Orders](../01-domain/07-orders.md).
- `Payment` — a provider charge against one order: provider, provider reference, amount in milli units, currency, status.
- `Player` — value object of `userId` and `serverId`, validated before payment.
- `Money` — amount in integer milli units plus an ISO currency code. No floating point anywhere.

## Order lifecycle

See the state diagram in [07 Orders](../01-domain/07-orders.md#lifecycle).

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Ordinary 4FuN catalogue: hero, MLBB product grid, bundles. Each product offers actions to pay through the platform's custom checkout (bank transfer, labelled "Bank transfer") and to pay with wallet coins. |
| `/world` | Standalone 4FuN City experience. It has its own in-world shops, seller conversation, and checkout, with no navigation to or from the ordinary storefront. |
| `/mlbb/[product]/[method]` | Player step for a product and a method already chosen in the catalogue, where the product is the denomination slug and the method is `custom` or `coins`. Shows the price, lists the account's saved gaming profiles, accepts a new player id and server id, and offers to save them. |
| `/account/login` | Sign in to a client account. |
| `/account/register` | Create a client account. |
| `/account/profiles` | Add, list and remove gaming profiles for the signed-in client. A new profile's player id and server id are checked with the distributor first, and the returned in-game name is stored on the profile. |
| `/checkout/fake/[reference]` | Fake payment page used in fake payment mode. |
| `/account` | Account overview showing the account identity with an editable avatar and username, level progress, wallet balance, saved gaming profiles and recent order history; the wallet, profiles and order history remain reachable from the overview and sidebar. |
| `/order/[token]` | Order status for the client, reachable only by an unguessable token. |
| `/management/*` | Back office, behind a single admin login — see [06 Back Office](06-back-office.md). |

## 4FuN City world

The standalone `/world` route opens a full-screen, isometric MOBA battlefield rendered with React Three Fiber and three.js. The world UI lives in the independent `src/world-client/` module, exported through one barrel; the route is a thin shell. It reads only the public API (`/api/storefront`, `/api/players/verify`, `/api/checkout`, `/api/payments/fake`) and the typed `@/api/contracts` boundary, so it shares the centralized moba-4fun service without importing server or domain logic. It is isolated from the ordinary storefront: the two do not link to each other.

- The map is a daylight island with a diagonal river and plank bridge, a dirt
  lane, rocky cliffs, instanced trees, grass and flowers, and a merchant plaza.
- The MLBB flagship shop is a conversation with Salem, the diamond broker. Salem introduces the shop, reads the news, shows the bundles, walks through player identity and payment, and completes the fake payment in the dialogue HUD; no parchment modal is used for the seller flow. Other games are portals; PUBG is the first, and the shop manifest is the single place to add the next game.
- Walking within range of the MLBB shop raises the in-world "talk" ribbon; the action opens the conversation, not a product page. The PUBG portal opens a coming-soon letter.
- A typed roster manifest supplies the original chibi heroes. The selected hero is playable; the other entries stand or patrol, so adding a roster line adds a character without touching the scene code.
- The camera is a clamped isometric follow rig: the map footprint stays inside the frame, so the world edge never drifts into view. The stage is exactly `100dvh`.
- The camera is an orthographic isometric rig with responsive zoom and a clamped follow center. Tap-to-move, WASD/arrows, and Enter at the nearest kiosk are supported; drag/tap never traps page scroll.
- On phones the world offers a landscape full-screen mode with a left movement joystick and right-side basic attack and dash buttons. The joystick is analog; dash is a short collision-checked burst with a four-second cooldown; attack uses `F` on keyboard or the attack button on touch.
- The Controls panel rebinds forward, back, left, right, attack, dash, and interact keys on desktop and stores them in local storage. Defaults are WASD, `F`, `Shift`, and `E`; `Enter` remains an interact shortcut. The mobile HUD only appears on coarse touch screens, never a narrow desktop window. Dash cooldown is 2.5 seconds; attack cooldowns are shorter per weapon. The phone joystick is a floating thumb pad whose origin is the first touch in the left lower area.
- A compact minimap sits top-left with the player arrow, NPCs, shops, dummies, river, and lane. The roster chips moved out of the bottom-left into a Players button/panel that lists active heroes and Salem, and selecting a hero there changes the playable character. The seller conversation is a short bottom HUD, not a quarter-screen modal. The compact logo-and-statement header is used on desktop and phone; the cooldown boxes are two centered icon-only buttons; the dash leaves a trail from the dash start position, and mouse clicks never move the hero. The route shows a custom 4FuN logo preloader with a rotating ring until the public API responds. The phone camera uses a tighter view so characters and labels read larger; Controls rebinding is desktop-only.
- Movement is keyboard/joystick only; mouse clicks never move the hero. Dash latches its direction at press, buffers a press for up to 200 ms, and leaves a short `Trail` effect. A bottom skill bar shows Attack and Dash cooldowns and is clickable. `Tab` opens the active-players panel. The world page locks body scroll and fills `100dvh`; phone landscape uses a compact logo/statement, a 6rem minimap, and no desktop attack/controls layer.
- The dash trail starts at the dash origin. Every hero and Salem has a faint colour ring; the player has a subtle attack-range ring that turns green when a living training dummy is inside range. The world is 112×88 with a 28-unit orthographic view, larger characters and labels, shorter attack cooldowns, and a 2.5s dash cooldown. Attack uses a faster clip with a procedural slash arc. The logo-and-statement header is compact on desktop and phone; cooldown boxes are icon-only.
- Terrain, water, lane, kiosks, props, and training dummies are procedural. Characters and the merchant are CC0 KayKit Adventurers GLBs under `public/models/kaykit/`, with the licence and modifications recorded in `public/models/assets-licenses.md`. No MLBB or other proprietary character assets are used. Movement uses derived static and dynamic colliders; the player swings or casts at original training dummies, never at the shop or NPCs.
- The scene loads as its own client chunk only when the section approaches the viewport, pauses when it leaves, and caps device pixel ratio. The five CC0 character files are about 2.7 MB total and include the idle, walk, sit, melee, cast, and cheer clips. Reduced motion keeps the world but disables automatic animation; missing WebGL or a failed chunk shows the static gradient fallback with the shop links intact.
- Desktop gets the bloom/vignette/SMAA stack; mobile skips postprocessing. The in-world letter handles pack selection, saved/new player, method, promo, terms, fake payment, and the final order token without redirecting.

## Checkout flow

The end-to-end guest purchase is [JNY-001](journeys/JNY-001-guest-buys-topup-end-to-end.md).

## Pricing

Pricing and markup are defined in [04 Pricing and markup](../01-domain/04-pricing-markup.md). The storefront stores the sale price in USD milli, derives the EGP display price from the treasury WAC, and derives the coin price from the coin value.

A product is listed only when it has at least one confirmed sell-price row and the treasury has a WAC; otherwise no products are listed and a direct product/method URL returns 404. The EGP price derivation is defined in [04 Pricing and markup](../01-domain/04-pricing-markup.md).

## Back office

Admin behaviour is specified in [06 Back Office](06-back-office.md). The storefront links to no admin route.

## Acceptance

- Every available product offers working payment choices for the offered methods (`custom` bank transfer and wallet coins).
- Paying with coins debits the wallet by the coin price and leaves the order paid.
- An invalid player id never reaches payment.
- A valid player check stores the in-game name on the order and it is shown on the order page.
- A client can complete a purchase without an account.
- A guest who saves details is registered and returns to the same player step with the profile saved.
- A signed-in client sees only its own order history; a guest order stays reachable by its token.
- A saved gaming profile fills the player id and server id without retyping.
- One client cannot open another client's order.
- A promo code is validated before the order is created and consumed at creation; an invalid, expired, exhausted or inactive code creates no discounted order.
- A failed distributor order ends `REFUNDED` and the client sees the reason.

## Tests

Unit and contract tests with Vitest, end-to-end with Playwright, per [00 Method / TDD](../00-method/01-tdd.md).
