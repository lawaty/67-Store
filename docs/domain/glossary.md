# Glossary

`Docs / Domain / Glossary`

Status: Decision: Accepted · Implementation: In progress.

Moba 4FuN (M4F) is a knowledge-driven community for Mobile Legends: Bang Bang players — see [product/overview](../product/overview.md) for the canonical definition.

Ubiquitous language for the platform. A term enters code only after it is defined here.

## Platform and community

| Term | Meaning |
| --- | --- |
| Moba 4FuN (M4F) | The platform: a community for Mobile Legends: Bang Bang players. See the [Architecture overview](../architecture/overview.md) for the system, subsystem, feature and component vocabulary. |
| Social profile | A client's public persona: handle, display name, bio, avatar, interests. |
| Handle | A client's unique public name. |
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
| Anonymous guest | An unverified visitor without an account. Can contribute anonymously with a distinct marker; preferences are kept in the browser. Not the recommended path — the platform recommends full registration. |
| Verified player | A gaming profile proven to belong to its client. The EngagementLevel (newbie / intermediate / expert) is a separate concept derived from reputation progression. |
| Verified account | A client account granted notable status manually. |
| Verified expert | A client granted an expert credential in one role or one hero — expertise recognition only, not the coach role and not team membership. |
| Platform role | One of normal user, coach, or admin. A client holds exactly one. |
| Normal user | The default platform role for every registered player: posts, comments, follows, and carries reputation levels and verification. |
| Coach | The platform role held by M4F team members who coach players and review guides. A coach holds an ExpertCredential and TeamMembership, but the expert credential, the coach role, and team membership are granted independently — none implies another. |
| Admin | The operator role: manages verification, moderation, the M4F team, taxonomy and the store. |
| M4F team | The internal team, drawn from verified expert players and chosen by admins. Membership is granted through M4F acceptance, independently of reputation level and expert credentials. |
| Standard guide | A guide written by the M4F team, published in its own section, separate from the global feed. |
| ExpertCredential | The recognition of expertise in one role or one hero, with evidence, granted or revoked by an admin — distinct from the coach role and from team membership. |
| EngagementLevel | The player's progression tier — newbie / intermediate / expert — derived from reputation progression. |
| TeamMembership | Accepted membership of the M4F team, distinct from reputation level and expert credentials. |
| MLBB role | An in-game role: gold, exp, mid, jungler, roam. Reference data. |
| Hero | An MLBB hero. Reference data; soft-deactivated, never deleted. |
| Taxonomy | Admin-maintained reference data: roles, heroes, interests. |
| Coaching | Tutoring: a coach reviews the games of a specific player and tells them what to do. Not authored lessons. |
| AI replay analyzer | A planned AI tool that analyzes the games of a specific player and tells them what to do. |
| AI game assistant | A planned AI tool: a chatbot you can ask about the game. |
| Notification | An in-app record telling a client about an event that concerns them. |

## Reputation and benefits

| Term | Meaning |
| --- | --- |
| Expertise | A capability or qualification in a particular area. |
| Contribution | Something a user provides to the community. |
| Community feedback | Signals that help M4F identify contributions for review. |
| Community reaction | A signal about a contribution — feedback that helps M4F identify contributions for review. Informative, not authoritative; never automatically penalizes. |
| M4F evaluation | The authoritative assessment of a contribution when review is needed. |
| Reputation / engagement | The accumulated standing earned through contributions, adjusted by authorized penalties. |
| Benefits | Entitlements determined by engagement progression and applicable membership rules. |
| M4F membership | An organizational status granted through M4F acceptance. |

## Commerce

These terms define commerce, one of the community's subsystems. Treasury and pricing mechanics are defined in the [Store context](contexts/store.md).

| Term | Meaning |
| --- | --- |
| Distributor | The upstream provider that delivers topups to us and is paid wholesale. |
| Client | The party: a person on the platform, whatever features they use. |
| Client account | The sign-in record: who logged in — never what they may do. |
| Gaming profile | A claim about a game account — in-game name, user id, server id — that verification can prove. It is not the social persona. |
| Preference | A value a client saves on its account, such as a player id or a currency. |
| Player | The in-game account that receives a topup. For MLBB it is the pair of user id and server id (zone). |
| Topup | A purchase of in-game currency or a pass, delivered to a player's game account. |
| Game | A title we sell topups for, identified by its distributor game code. The first is Mobile Legends: Bang Bang. |
| Catalogue | The products a game offers at the distributor, each with the USD amount we are charged. |
| Product | One purchasable denomination of a game: a diamond amount, a pass or a pack, identified by the distributor catalogue id and name. |
| Manual order | An order an admin creates for a registered client, settled through the custom checkout. |
| Money | An exact amount in one currency. |
| Order | A client's purchase of one product for one player, with one price and one fulfilment outcome. |
| Order source | Where an order came from: the shop or an admin. |
| Order token | An unguessable reference that lets a client open their order without an account. |
| Payment | Money received from the client through a payment provider, in one currency, tied to one order or to one checkout. |
| Cart | A client's unpaid selection of products with quantities, for one game. Checkout binds the cart to one player and pays for it in one act. See the [Store context](contexts/store.md). |
| Cart item | One product and its quantity (1–20) inside a cart. A quantity of N becomes N orders at checkout. |
| Checkout | One payment for a cart: one client, one player, one payment, and the orders it created. Each order keeps its own product, price, fulfilment and refund. |
| Fulfilment | The delivery of an order through the distributor, and the record of what the distributor reported back. |
| Distributor price | The catalogue amount, in USD, that the distributor charges us for a product. |
| Sell price | The published price for a product × level. The draft is the recommendation; the published price is what the storefront and checkout use. |
| StorePurchaseTier | The store's buyer tier from purchase volume — a different concept from EngagementLevel. |
| Markup | The profit component of a price. The level's percent is the fallback when the pricing rules define no margin for that level. |
| Promo code | A redeemable discount code, either a percentage or a fixed amount, with an optional usage cap and expiry, consumed when an order is created. |
| Redemption | The record that ties one promo code to one order; a code cannot be redeemed twice for the same order. |
| USDT | The dollar-denominated token we buy and load into the distributor. |
| Treasury | The USDT we hold with the distributor, its EGP cost, and its funding/consumption records. |
| Funding lot | One USDT purchase with its EGP cost. |
| WAC | Weighted average cost: the remaining EGP basis divided by the remaining USDT. Buying moves it; spending leaves it unchanged. |
| Consumption | The USDT an order removes from the treasury when it is delivered, recorded once per order at the order's snapshot WAC. |
| Custom checkout | The launch payment path: a customer transfers to the platform's bank or wallet, submits the transaction reference, and the platform matches it against its own records. No third-party gateway. |
| P2P rate | The EGP price of 1 USDT on the peer-to-peer market; the dashboard's market-rate reference. |
| Draft price | The live recommendation for a product × level, recomputed from the current cost and pricing rules. It is shown in the back office and is not customer-facing. |
| Published price | An explicitly published price for a product × level, written only by publish. Storefront and checkout read published prices only. |
