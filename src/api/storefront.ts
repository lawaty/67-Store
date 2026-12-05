/**
 * Assembles the storefront read model for a viewer and audience.
 * Loads products, pricing inputs, profiles, and defaults, then presents priced
 * product DTOs with confirmed per-level sell prices.
 */
import type { Container } from "@/container"
import { productAvailability, readStorefrontDefaultMethod, type Product, type StorefrontMethod } from "@/catalogue"
import { money, type CurrencyCode } from "@/shared/money"
import { sellPriceAmounts } from "@/shared/sell-price"
import { coinsForLegacyUsd, readAvailableUsdtValue, readCoinIndex, readCoinValue } from "@/treasury"
import { readQualifyingVolume, readVipLevels, resolveLevelKey, type ProductSellPrice } from "@/ordering"
import type { ProfileDto, StorefrontDto, StorefrontGatewaysDto, StorefrontProductDto } from "./contracts"
import { wacEgpPrice } from "./pricing"

export type Viewer = {
  readonly accountId: string | null
  readonly clientId: string | null
}

async function currentViewer(): Promise<Viewer> {
  const { cookies } = await import("next/headers")
  const { sessionFromRequest } = await import("./auth")
  const cookieStore = await cookies()
  const cookieHeader = cookieStore.toString()
  const session = await sessionFromRequest(new Request("http://localhost", { headers: { cookie: cookieHeader } }))
  return session === null ? { accountId: null, clientId: null } : { accountId: session.accountId, clientId: session.clientId }
}

export type Audience = "default" | "client"

export type DisplayPrice = {
  readonly levelKey: string
  readonly priceValue: number
  readonly currency: "USD"
  readonly price: { readonly value: number; readonly currency: "USD" }
  readonly egp: { readonly value: number; readonly currency: "EGP" }
  readonly coins: number
}

function lowestConfirmedLevelKey(levels: readonly { readonly key: string; readonly coins: number }[]): string {
  return levels.reduce((lowest, level) => (level.coins < lowest.coins ? level : lowest), levels[0]).key
}

function derivedPriceValue(costValue: number, row: ProductSellPrice): number {
  return sellPriceAmounts({
    costValue,
    currency: row.currency as CurrencyCode,
    reservePercent: row.reservePercent,
    profitPercent: row.profitPercent,
  }).priceValue
}

function pickConfirmedRow(rows: readonly ProductSellPrice[], levelKey: string, costValue: number): ProductSellPrice {
  const row = rows.find((r) => r.levelKey === levelKey)
  if (row) return row
  if (rows.length === 1) return rows[0]
  // Fallback: lowest derived price to avoid leaking legacy/computed values.
  return rows.reduce((best, r) => (derivedPriceValue(costValue, r) < derivedPriceValue(costValue, best) ? r : best), rows[0])
}

function toDisplayPrice(row: ProductSellPrice, costValue: number, wacEgpValue: number, coinIndexValue: number): DisplayPrice | null {
  const priceValue = derivedPriceValue(costValue, row)
  const price = money(priceValue, "USD")
  const egpMoney = wacEgpPrice(price, wacEgpValue)
  if (egpMoney === null) return null
  return {
    levelKey: row.levelKey,
    priceValue,
    currency: "USD",
    price: { value: price.value, currency: "USD" },
    egp: { value: egpMoney.value, currency: "EGP" },
    coins: coinsForLegacyUsd(priceValue, coinIndexValue),
  }
}

async function readWacEgpValue(c: Pick<Container, "treasury">): Promise<number | null> {
  try {
    return (await c.treasury.snapshot()).wacEgpValue
  } catch {
    return null
  }
}

/**
 * Returns the confirmed price a visitor sees for a product. Resolves the
 * visitor's level exactly as checkout does (guests / zero qualifying volume →
 * the lowest configured level) and selects that level's confirmed price row.
 * One home for listing and product/method display.
 */
export async function resolveDisplayPrice(
  c: Pick<Container, "activity" | "products" | "settings" | "sellPrices" | "treasury">,
  productId: string,
  viewer: Viewer,
  now: Date = new Date(),
): Promise<DisplayPrice | null> {
  const [rows, coinsConsumed, wacEgpValue, coinIndex, products] = await Promise.all([
    c.sellPrices.listByProduct(productId),
    readQualifyingVolume(c.activity, viewer.clientId, now),
    readWacEgpValue(c),
    readCoinIndex(c.settings),
    c.products.listAll("mlbb"),
  ])
  if (rows.length === 0) return null
  if (wacEgpValue === null) return null
  const found = products.find((product) => product.id === productId)
  if (found === undefined) return null
  const levelKey = await resolveLevelKey(c.settings, "mlbb", coinsConsumed)
  return toDisplayPrice(pickConfirmedRow(rows, levelKey, found.cost.value), found.cost.value, wacEgpValue, coinIndex.coinValue)
}

export async function resolveLowestDisplayPrice(
  c: Pick<Container, "products" | "settings" | "sellPrices" | "treasury">,
  productId: string,
): Promise<DisplayPrice | null> {
  const [rows, levels, wacEgpValue, coinIndex, products] = await Promise.all([
    c.sellPrices.listByProduct(productId),
    readVipLevels(c.settings, "mlbb"),
    readWacEgpValue(c),
    readCoinIndex(c.settings),
    c.products.listAll("mlbb"),
  ])
  if (rows.length === 0) return null
  if (wacEgpValue === null) return null
  const found = products.find((product) => product.id === productId)
  if (found === undefined) return null
  const levelKey = lowestConfirmedLevelKey(levels)
  return toDisplayPrice(pickConfirmedRow(rows, levelKey, found.cost.value), found.cost.value, wacEgpValue, coinIndex.coinValue)
}

/**
 * Resolves the confirmed price the current storefront visitor sees for a product.
 * Obtains the container and request session internally so UI callers stay at the
 * allowed API boundary. Behaviour is identical to resolveDisplayPrice for the
 * current viewer (guests / zero qualifying volume → lowest configured level).
 */
export async function resolveDisplayPriceForCurrentVisitor(
  productId: string,
  now: Date = new Date(),
): Promise<DisplayPrice | null> {
  const { getContainer } = await import("./container")
  const c = getContainer()
  const viewer = await currentViewer()
  return resolveDisplayPrice(c, productId, viewer, now)
}

export async function readStorefront(c: Container, viewer: Viewer, audience: Audience, now: Date = new Date()): Promise<StorefrontDto> {
  void audience
  const [products, levels, wacEgpValue, coinIndex, defaultMethod, gatewaySettings] = await Promise.all([
    c.products.listActive("mlbb"),
    readVipLevels(c.settings, "mlbb"),
    readWacEgpValue(c),
    readCoinIndex(c.settings),
    readStorefrontDefaultMethod(c.settings),
    c.gatewaySettings(),
  ])

  const gateways: StorefrontGatewaysDto = {
    card: gatewaySettings.card,
    wallet: gatewaySettings.wallet,
    crypto: gatewaySettings.crypto,
    coins: gatewaySettings.coins,
  }

  const profiles = viewer.accountId === null ? [] : await c.gamingProfiles.listByAccount(viewer.accountId)

  let sellableUsdtValue: number | null = null
  try {
    sellableUsdtValue = await readAvailableUsdtValue({
      recordedUsdt: async () => (await c.treasury.snapshot()).usdtValue,
      coinsOutstanding: () => c.coinSupply.totalCoins(),
      coinValue: () => readCoinValue(c.settings),
      reserveUsdtValue: async () => c.productReserves.totalBalance(),
    })
  } catch {
    sellableUsdtValue = null
  }

  // Products with no confirmed per-level sell prices are not purchasable and
  // are excluded from the listing.
  const confirmedLists = await Promise.all(products.map((product) => c.sellPrices.listByProduct(product.id)))
  const purchasable = products
    .map((product, index) => ({ product, rows: confirmedLists[index] }))
    .filter((x): x is { product: (typeof products)[number]; rows: ProductSellPrice[] } => x.rows.length > 0)

  const coinValue = coinIndex.coinValue / 100
  const lowestLevelKey = lowestConfirmedLevelKey(levels)

  // A coin balance is a prepaid reserve: spending coins releases that reserve, so
  // coin purchases are affordable whenever the viewer's own balance covers the
  // coin price, independent of the treasury's direct-pay headroom.
  const coinBalance = viewer.clientId === null ? null : (await c.wallets.getOrCreate(viewer.clientId)).coinBalance

  const productDtos = wacEgpValue === null
    ? []
    : purchasable.flatMap(({ product, rows }) => {
        const availability = productAvailability({
          active: true,
          costValue: product.cost.value,
          sellableUsdtValue,
        })
        const storefrontAvailability: StorefrontAvailability = {
          buyable: availability.buyable,
          fundingGapValue: availability.fundingGapValue,
          unavailableReason: availability.unavailableReason === "inactive" ? null : availability.unavailableReason,
        }
        // Listing shows the product's lowest confirmed level price (starting price).
        const display = toDisplayPrice(pickConfirmedRow(rows, lowestLevelKey, product.cost.value), product.cost.value, wacEgpValue, coinIndex.coinValue)
        return display === null ? [] : [presentProduct(product, display, storefrontAvailability, coinBalance)]
      })

  return {
    signedIn: viewer.accountId !== null,
    products: productDtos,
    coinValue,
    profiles: profiles.map(presentProfile),
    defaultMethod,
    gateways,
  }
}

export async function readDefaultMethod(c: Container): Promise<StorefrontMethod> {
  return readStorefrontDefaultMethod(c.settings)
}

type StorefrontAvailability = {
  readonly buyable: boolean
  readonly fundingGapValue: number
  readonly unavailableReason: "insufficient_funds" | "unknown_balance" | null
}

export function presentProduct(
  product: Product,
  price: DisplayPrice,
  availability: StorefrontAvailability,
  coinBalance?: number | null,
): StorefrontProductDto
export function presentProduct(
  product: Product,
  row: ProductSellPrice,
  wacEgpValue: number,
  coinIndexValue: number,
  availability: StorefrontAvailability,
  coinBalance?: number | null,
): StorefrontProductDto
export function presentProduct(
  product: Product,
  priceOrRow: DisplayPrice | ProductSellPrice,
  availabilityOrWacEgpValue: StorefrontAvailability | number,
  coinIndexValueOrCoinBalance?: number | null,
  availabilityArg?: StorefrontAvailability,
  coinBalanceArg?: number | null,
): StorefrontProductDto {
  let display: DisplayPrice
  let availability: StorefrontAvailability
  let coinBalance: number | null
  if (typeof availabilityOrWacEgpValue === "number") {
    const rowDisplay = toDisplayPrice(priceOrRow as ProductSellPrice, product.cost.value, availabilityOrWacEgpValue, coinIndexValueOrCoinBalance ?? 0)
    if (rowDisplay === null) throw new RangeError()
    display = rowDisplay
    availability = availabilityArg as StorefrontAvailability
    coinBalance = coinBalanceArg ?? null
  } else {
    display = priceOrRow as DisplayPrice
    availability = availabilityOrWacEgpValue
    coinBalance = coinIndexValueOrCoinBalance ?? null
  }
  // A coin balance is a prepaid reserve: spending coins releases that reserve, so
  // coin purchases are affordable whenever the viewer's own balance covers the
  // coin price, independent of the treasury's direct-pay headroom.
  const coinsGap = coinBalance === null ? 0 : Math.max(0, display.coins - coinBalance)
  return {
    id: product.id,
    name: product.name,
    price: display.price,
    egp: display.egp,
    coins: display.coins,
    isDiamond: /^\d+$/.test(product.name),
    directPayAvailable: availability.buyable,
    buyable: availability.buyable,
    coinsBuyable: coinBalance !== null && coinsGap === 0,
    coinsGap,
    fundingGapValue: availability.fundingGapValue,
    unavailableReason: availability.unavailableReason,
  }
}

export function presentProfile(profile: {
  readonly id: string
  readonly userId: string
  readonly serverId: string
  readonly game: string
  readonly playerName?: string | null
  readonly createdAt?: string | null
}): ProfileDto {
  return {
    id: profile.id,
    userId: profile.userId,
    serverId: profile.serverId,
    game: profile.game,
    playerName: profile.playerName ?? null,
    createdAt: profile.createdAt ?? null,
    preferred: false,
  }
}
