# 03 — Glossary

`Docs / 01 Domain / Glossary`

Status: Defined

Ubiquitous language for the platform. A term enters code only after it is defined here.

## Platform and community

| Term | Meaning |
| --- | --- |
| 4FuN | The social platform for Mobile Legends: Bang Bang players; the shop is one section. |
| Social profile | A client's public persona: handle, display name, bio, avatar, interests. 1:1 with a client. |
| Handle | The unique public slug at `/u/{handle}`. |
| Follow | A one-way edge: a client subscribes to another's public activity. |
| Follower | A client that follows another. |
| Block | A mutual-prevention edge: neither client sees the other's content or can follow them. |
| Mute | A one-way preference: the muting client stops seeing the other's content, silently. |
| Post | Content a client publishes to its profile and followers. |
| Comment | A reply to a post, authored by a client. |
| Reaction | A positive signal on a post or comment (a like). |
| Feed | The ordered list of posts a client sees. A query over content and graph, not a context. |
| Report | A client's claim that content or a profile violates policy. |
| Moderation action | An immutable record of an enforcement decision: who, when, why. |
| Verified player | A gaming profile proven to belong to its client. |
| Verified account | A client account granted notable status manually. |
| Verified expert | A client granted expertise in one role or one hero, not in general. |
| Expert credential | The record of an expert grant: scope, evidence, reviewer, revocation. |
| Role | An MLBB role: gold, exp, mid, jungler, roam. Reference data. |
| Hero | An MLBB hero. Reference data; soft-deactivated, never deleted. |
| Taxonomy | Admin-maintained reference data: roles, heroes, interests. |
| Course | An offering a verified expert lists, scoped to a role or hero. |
| Course enquiry | A client's request to an expert about a course. |
| Notification | An in-app record telling a client about an event that concerns them. |

## Commerce

The shop is one section of the platform (see [01 Overview](01-overview.md)). These
terms define that capability.

| Term | Meaning |
| --- | --- |
| Distributor | The upstream provider that delivers topups to us and is paid wholesale. |
| Client | Anyone who buys from 4FuN. |
| Client account | A registered client's record: credentials, saved preferences and order history. |
| Gaming profile | A saved player identity on a client account: a label, a user id and a server id, reused for repeat topups. |
| Wallet | A client's balance in FuN Coins. It is shown in the account and credited by the back office. |
| Coin (FuN Coins) | The customer's prepaid credit in the wallet. One coin is worth the coin value, initially 1 cent (0.01 USDT); the coin index moves it with distributor costs. |
| Coin index | A dimensionless multiplier that tracks changes in distributor product costs. Coin value = index USD cents. Defined in [Pricing and markup](04-pricing-markup.md#coin-index). |
| Preference | A value a client saves on its account, such as a player id or a currency. |
| Player | The in-game account that receives a topup. For MLBB it is the pair `userId` and `serverId` (zone). |
| Topup | A purchase of in-game currency or a pass, delivered to a player's game account. |
| Game | A title we sell topups for, identified by its distributor game code. The first is `mlbb` (Mobile Legends: Bang Bang). |
| Catalogue | The products a game offers at the distributor, each with the USD amount we are charged. |
| Product | One purchasable denomination of a game: a diamond amount, a pass or a pack, identified by the distributor catalogue id and name. |
| Manual order | An ordinary order with source `MANUAL`, created by staff for a registered client and paid from the client's wallet. |
| Milli | The unit of `Money.value`: 1/1000 of the currency's major unit; the only money precision in code. |
| Money | An amount in integer milli units plus an ISO currency code. Never a float. |
| Order | A client's purchase of one product for one player, with one price and one fulfilment outcome. |
| Order source | The origin of an order: `STOREFRONT` (default) or `MANUAL`. |
| Order token | An unguessable reference that lets a client open their order without an account. |
| Payment | Money received from the client through a payment provider, in one currency, tied to one order or to one checkout. |
| Cart | A client's unpaid selection of products with quantities, for one game. Checkout binds the cart to one player and pays for it in one act. See [Cart](../03-specs/10-cart.md). |
| Cart item | One product and its quantity (1–20) inside a cart. A quantity of N becomes N orders at checkout. |
| Checkout | One payment for a cart: one client, one player, one payment, and the orders it created. Each order keeps its own product, price, fulfilment and refund. |
| Fulfilment | The delivery of an order through the distributor, and the record of what the distributor reported back. |
| Distributor price | The catalogue amount, in USD, that the distributor charges us for a product. |
| Sell price | The published price for a product × level. The draft is the recommendation; the published row is what the storefront and checkout use. |
| Level | The tier chosen by a buyer's 30-day qualifying volume; guests use the lowest. See [Pricing and markup](04-pricing-markup.md#draft-and-published-price). |
| Price partition | A price split into `cost + reserve + profit`. The draft uses the rule percentages; a published row uses its stored percentages. |
| Reserve share | The reserve component of an order's price. At delivery it is allocated to the product's reserve bucket. |
| Profit share | The profit component of an order's price. |
| Percent | A rate stored as an exact integer in hundredths of a percent: `2000` = 20.00%. Display and input convert at the boundary; no rate is stored as a floating-point fraction. |
| Markup | The profit component of a price. The level's percent is the fallback when the pricing rules define no margin for that level. |
| Base markup | The fallback markup percent used when the VIP curve has no breakpoint for the level. |
| VIP curve | A non-increasing markup curve over 30-day delivered coins consumed. It supplies the level percent when no rule margin is configured. |
| Markup override | A per-client markup percent. It does not override a configured rule margin in the draft. |
| Coins consumed (30-day) | Delivered coins consumed in the last 30 days; the VIP curve's input. |
| Product pricing formula | The per-product multiplier/adjustment formula. It is shown as a trace but does not feed the draft; the draft uses pricing rules. |
| Pricing trace | The recorded inputs and ordered steps of a quoted price in the recommendation chain. |
| Distributor balance | The USD credit held with the distributor that orders are charged against. |
| Promo code | A redeemable discount code, either a percentage or a fixed amount, with an optional usage cap and expiry, consumed when an order is created. |
| Redemption | The record that ties one promo code to one order; a code cannot be redeemed twice for the same order. |
| Distributor cost snapshots | The distributor price recorded on the order at creation, so margin does not drift when the catalogue price changes. |
| USDT | The dollar-denominated token we buy and load into the distributor; the unit of account behind every coin. |
| Treasury | The USDT we hold with the distributor, its EGP cost, and its funding/consumption records. |
| Funding lot | One purchase of USDT loaded into the distributor, recording the total EGP paid including fees and the USDT received, in milli-USDT (1 USDT = 1,000). Append-only. |
| WAC | Weighted average cost: the remaining EGP basis divided by the remaining USDT. Buying moves it; spending leaves it unchanged. |
| Consumption | The USDT an order removes from the treasury when it is delivered, recorded once per order at the order's snapshot WAC. |
| COGS | Cost of goods sold: what a delivered product cost us in EGP, at the order's snapshot WAC. |
| Reserve bucket | A per-product reserve balance in the product currency, derived from `RESERVE_IN` and `RESERVE_RELEASE` movements. |
| Reserve ceiling | The absolute cap on a product's reserve bucket. A null ceiling means 2 × the product's current cost. |
| Reserve overflow | The part of an order's reserve share that exceeds the bucket room or the liquidity headroom. It is booked as profit and stored on the order. |
| Liquidity headroom | `max(0, recorded USDT − coin backing − total bucket balances)`. It caps reserve allocations and manual reserves. |
| Deposit | A customer payment in a currency that issues coins at that currency's deposit rate. |
| Deposit rate | How many of a currency's smallest units buy one coin. The USD base is the coin value; EGP uses `max(WAC, market)`; other currencies use their peg plus spread. |
| Average coin funding cost | The EGP cost of issued coins: Σ deposit EGP value ÷ Σ coins issued. An admin accounting metric; it does not drive pricing. See [Treasury](05-treasury.md#average-coin-funding-cost). |
| Total USDT (الإجمالي) | The live distributor balance; recorded USDT plus free USDT. |
| Recorded USDT (المسجل) | Confirmed funding minus consumption: the treasury's book balance, and the basis for reserved calculations. |
| Free USDT (الحر / غير المسجل) | Total USDT minus recorded USDT: the live balance not in the books. |
| Reserved USDT (المحجوز) | USDT set aside to back outstanding coins (coins outstanding × coin value). It is separate from per-product reserve buckets. |
| Available USDT (المتاح) | Recorded USDT minus reserved USDT; the amount that determines sellable coins and product buyability. |
| Customer coin liability (التزامات العملاء) | The coins owed to clients, equal to coins outstanding; reserved USDT backs it. |
| Coverage | The live distributor USDT balance divided by reserved USDT. An internal invariant check, not a dashboard metric. |
| Trading margin | The markup in USDT, known at delivery: sell price minus distributor cost. Independent of exchange rates. |
| FX result | The gain or loss at deposit from holding USDT bought earlier, valued in EGP. |
| Break-even rate | The EGP-per-USDT rate at which a deposit neither gains nor loses against WAC; currently the same value as WAC. |
| Order snapshot | The level, markup percent, coins consumed, coin value, pricing trace, and confirmed partition recorded at placement; delivery adds the reserve overflow. |
| Custom checkout | The launch payment path: a customer transfers to the platform's bank or wallet, submits the transaction reference, and the platform matches it against transactions ingested from the operators' devices. No third-party gateway. |
| Paymob | The payment provider that processes card and wallet payments in EGP; it hosts the payment page and confirms each payment by HMAC-signed callback. |
| Intention | Paymob's hosted-checkout payment request; the app creates one per charge and Paymob returns a client secret that opens its payment page. |
| P2P rate | The EGP price of 1 USDT on the peer-to-peer market; the dashboard's market-rate reference. |
| Trend window | The trend chart's selectable 7/14/30-day view (default 30), moved in whole-day steps across up to 90 days of retained history; distinct from the P2P aggregation window. |
| Coins outstanding | The sum of all wallet coin balances; reserved at the current coin value. |
| Pricing rule | A per-game set of reserve and profit-margin formulas plus cost bands, stored under `pricing-rules:<game>`. The draft price is computed from it. See [04 Pricing and markup](04-pricing-markup.md#pricing-rules). |
| Cost band | A non-overlapping cost range in a pricing rule. The band containing the current cost supplies its reserve and level margins; otherwise the default rule applies. |
| Linear percent formula | `basePercent + slopePerUnit × cost`. Percents use a 10,000 scale, the slope is percent per 1 USD, and the result is clamped to 0–100,000. |
| Draft price | The live recommendation for a product × level, recomputed from the current cost and pricing rules. It is shown in the back office and is not customer-facing. |
| Published price | An explicit `ProductSellPrice` row for a product × level, written only by publish. Storefront and checkout read published prices only. |
