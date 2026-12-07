import { describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { money } from "@/shared/money"
import { order, player } from "@/ordering"
import { POLICY_VERSION } from "@/shared/legal"
import type { PromoCode } from "@/promos"
import { MAX_QUANTITY } from "@/cart/domain/cart"
import { percentFromAmount, sellPriceAmounts } from "@/shared/sell-price"
import { planCheckout, quoteCheckout, type CheckoutCartInput } from "./checkout-cart"

const promo = (p: Partial<PromoCode> & Pick<PromoCode, "id" | "code" | "kind">): PromoCode => ({
  id: p.id,
  code: p.code,
  kind: p.kind,
  percent: p.percent ?? null,
  amountValue: p.amountValue ?? null,
  maxUses: p.maxUses ?? null,
  uses: p.uses ?? 0,
  active: p.active ?? true,
  expiresAt: p.expiresAt ?? null,
})

const item = product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" })
const item2 = product({ id: "p2", distributorId: "d1", name: "172", cost: money(20000, "USD"), game: "mlbb" })
const buyer = client("c1")

const created = order({
  id: "o1",
  token: "t1",
  client: buyer,
  product: item,
  player: player("1", "2"),
  price: money(12000, "USD"),
  status: "CREATED",
  coinValue: 100,
  markupPercent: 2000,
  profileId: "prof-created",
})

const confirmedRow = (productId: string, levelKey: string, priceValue: number, costValue = 10000, currency: "USD" | "EGP" = "USD") => {
  const reservePercent = 1000
  const reserveValue = sellPriceAmounts({ costValue, currency, reservePercent, profitPercent: 0 }).reserveValue
  const profitValue = priceValue - costValue - reserveValue
  const profitPercent = percentFromAmount(profitValue, costValue)
  return {
    productId,
    levelKey,
    reservePercent,
    profitPercent,
    currency,
    confirmedAt: "2026-01-01T00:00:00.000Z",
  }
}

const defaultConfirmedPrices = (productId: string, priceValue = 12000, costValue = 10000, currency: "USD" | "EGP" = "USD") =>
  ["epic", "mythic", "immortal", "level_0", "level_1"].map((key) => confirmedRow(productId, key, priceValue, costValue, currency))

const input: CheckoutCartInput = {
  items: [{ productId: "p1", quantity: 1 }],
  method: "coins",
  profileId: "",
  userId: "1",
  serverId: "2",
  promoCode: "",
  locale: "en",
  termsAccepted: true,
}

const guest = { accountId: null, clientId: null }
const now = new Date("2026-11-06T00:00:00.000Z")
const deps = { newId: () => "id", now: () => now }

function fakeContainer(overrides: Partial<Container> = {}): Container {
  const base: any = {
    paymentProviderAvailable: async () => true,
    gatewaySettings: async () => ({ card: true, wallet: true, crypto: true, coins: true, fulfilmentEnabled: true }),
    products: { listActive: async () => [item, item2] },
    gamingProfiles: {
      listByAccount: async () => [],
      add: async (value: any) => ({ id: value.id, clientId: value.clientId, accountId: value.accountId ?? null, userId: value.userId, serverId: value.serverId, game: value.game, playerName: value.playerName ?? null, createdAt: null }),
    },
    distributor: { checkPlayer: async () => ({ valid: true, name: "Player" }) },
    coinSupply: { totalCoins: async () => 0 },
    treasury: { snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 0 }) },
    clients: { findById: async () => buyer, save: async () => {} },
    settings: { get: async () => null },
    productPricing: { get: async () => null },
    p2pRate: { read: async () => null },
    promos: { listAll: async () => [] },
    activity: { sumQualifiedVolumeSince: async () => 0 },
    sellPrices: { listByProduct: async (productId: string) => productId === "p1" ? defaultConfirmedPrices("p1", 12000, 10000) : productId === "p2" ? defaultConfirmedPrices("p2", 24000, 20000) : [] },
    productReserves: { totalBalance: async () => 0 },
    checkPrice: async () => ({ status: "ok" as const }),
    placeOrder: async (args: any) => ({ order: { ...created, markupPercent: args.markup.percent, coinValue: args.coinValue, profileId: args.profileId }, promoError: null }),
    ...overrides,
  }
  return base as Container
}

describe("quoteCheckout", () => {
  it("quotes a single line qty 1", async () => {
    const result = await quoteCheckout(fakeContainer(), guest, input, deps)
    expect(result).toEqual({
      ok: true,
      quote: {
        currency: "USD",
        subtotalValue: 12000,
        discountValue: 0,
        totalValue: 12000,
        orderCount: 1,
        items: [{
          productId: "p1",
          quantity: 1,
          unitPriceValue: 12000,
          discountValue: 0,
          lineTotalValue: 12000,
          orderCount: 1,
        }],
      },
    })
  })

  it("quotes multi-line with quantities", async () => {
    const result = await quoteCheckout(fakeContainer(), guest, {
      ...input,
      items: [{ productId: "p1", quantity: 2 }, { productId: "p2", quantity: 3 }],
    }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.quote.currency).toBe("USD")
    expect(result.quote.orderCount).toBe(5)
    expect(result.quote.subtotalValue).toBe(12000 * 2 + 24000 * 3)
    expect(result.quote.discountValue).toBe(0)
    expect(result.quote.totalValue).toBe(result.quote.subtotalValue)
    expect(result.quote.items).toEqual([
      { productId: "p1", quantity: 2, unitPriceValue: 12000, discountValue: 0, lineTotalValue: 24000, orderCount: 2 },
      { productId: "p2", quantity: 3, unitPriceValue: 24000, discountValue: 0, lineTotalValue: 72000, orderCount: 3 },
    ])
  })

  it("allocates fixed promo proportionally across expanded orders", async () => {
    const fixed = promo({ id: "promo1", code: "SAVE", kind: "FIXED", amountValue: 1000 })
    const container = fakeContainer({ promos: { listAll: async () => [fixed] } as any })
    const result = await quoteCheckout(container, guest, {
      ...input,
      items: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 1 }],
      promoCode: "SAVE",
    }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // prices 12000, 24000, total 36000, amount 1000 => shares 333, 666
    expect(result.quote.subtotalValue).toBe(36000)
    expect(result.quote.discountValue).toBe(1000)
    expect(result.quote.totalValue).toBe(35000)
    expect(result.quote.items[0]).toEqual({ productId: "p1", quantity: 1, unitPriceValue: 12000, discountValue: 333, lineTotalValue: 11667, orderCount: 1 })
    expect(result.quote.items[1]).toEqual({ productId: "p2", quantity: 1, unitPriceValue: 24000, discountValue: 667, lineTotalValue: 23333, orderCount: 1 })
    expect(result.quote.items.reduce((s, i) => s + i.discountValue, 0)).toBe(result.quote.discountValue)
    expect(result.quote.items.reduce((s, i) => s + i.lineTotalValue, 0)).toBe(result.quote.totalValue)
  })

  it("applies percentage promo per order", async () => {
    const pct = promo({ id: "promo2", code: "TEN", kind: "PERCENT", percent: 1000 })
    const container = fakeContainer({ promos: { listAll: async () => [pct] } as any })
    const result = await quoteCheckout(container, guest, {
      ...input,
      items: [{ productId: "p1", quantity: 2 }],
      promoCode: "TEN",
    }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    // 10% of 12000 = 1200 per order
    expect(result.quote.discountValue).toBe(2400)
    expect(result.quote.totalValue).toBe(21600)
    expect(result.quote.items[0]).toEqual({ productId: "p1", quantity: 2, unitPriceValue: 12000, discountValue: 2400, lineTotalValue: 21600, orderCount: 2 })
  })

  it("returns no promo discounts when no promo code", async () => {
    const result = await quoteCheckout(fakeContainer(), guest, { ...input, promoCode: "" }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.quote.discountValue).toBe(0)
  })

  it("returns price error when a line has no price in the method's currency", async () => {
    const container = fakeContainer({
      sellPrices: {
        listByProduct: async (productId: string) =>
          productId === "p1"
            ? defaultConfirmedPrices("p1", 12000, 10000, "USD")
            : ["epic", "mythic", "immortal", "level_0", "level_1"].map((key) => ({ productId: "p2", levelKey: key, reservePercent: 1000, profitPercent: 13000, currency: "EGP", confirmedAt: "2026-01-01T00:00:00.000Z" })),
      } as any,
    })
    const result = await quoteCheckout(container, guest, {
      ...input,
      items: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 1 }],
    }, deps)
    expect(result).toEqual({ ok: false, error: "price", item: "p2" })
  })

  it("quotes an EGP-priced line in EGP for the custom method", async () => {
    const container = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices("p1", 12000, 10000, "EGP") } as any,
    })
    const result = await quoteCheckout(container, guest, { ...input, method: "custom" }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.quote.currency).toBe("EGP")
    expect(result.quote.subtotalValue).toBe(12000)
    expect(result.quote.totalValue).toBe(12000)
    expect(result.quote.items[0]).toEqual({ productId: "p1", quantity: 1, unitPriceValue: 12000, discountValue: 0, lineTotalValue: 12000, orderCount: 1 })
  })

  it("rejects the custom method when the line is only USD-priced", async () => {
    const container = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices("p1", 12000, 10000, "USD") } as any,
    })
    const result = await quoteCheckout(container, guest, { ...input, method: "custom" }, deps)
    expect(result).toEqual({ ok: false, error: "price", item: "p1" })
  })

  it("quotes in USD for the coins method", async () => {
    const result = await quoteCheckout(fakeContainer(), guest, { ...input, method: "coins" }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.quote.currency).toBe("USD")
    expect(result.quote.totalValue).toBe(12000)
  })

  it("rejects invalid quantities", async () => {
    for (const quantity of [0, 21, -1, 1.5, Number.NaN]) {
      const result = await quoteCheckout(fakeContainer(), guest, { ...input, items: [{ productId: "p1", quantity }] }, deps)
      expect(result).toEqual({ ok: false, error: "quantity", item: "p1" })
    }
    expect(MAX_QUANTITY).toBe(20)
  })

  it("rejects duplicate products", async () => {
    const result = await quoteCheckout(fakeContainer(), guest, {
      ...input,
      items: [{ productId: "p1", quantity: 1 }, { productId: "p1", quantity: 2 }],
    }, deps)
    expect(result).toEqual({ ok: false, error: "duplicate", item: "p1" })
  })

  it("rejects empty items", async () => {
    const result = await quoteCheckout(fakeContainer(), guest, { ...input, items: [] }, deps)
    expect(result).toEqual({ ok: false, error: "items" })
  })

  it("returns per-line product/player/price error with item", async () => {
    const productErr = await quoteCheckout(fakeContainer({ products: { listActive: async () => [item2] } as any }), guest, input, deps)
    expect(productErr).toEqual({ ok: false, error: "product", item: "p1" })

    const playerErr = await quoteCheckout(fakeContainer({ distributor: { checkPlayer: async () => ({ valid: false, name: null }) } as any }), guest, input, deps)
    expect(playerErr).toEqual({ ok: false, error: "player", item: "p1" })

    const priceErr = await quoteCheckout(fakeContainer({ checkPrice: async () => ({ status: "held" as const, driftPercent: 300 }) as any }), guest, input, deps)
    expect(priceErr).toEqual({ ok: false, error: "price", item: "p1" })
  })

  it("returns promo-allocation when fixed promo exceeds cap", async () => {
    // cost 10000, price 12000 => cap 2000 per order; qty 1, amount 3000 exceeds
    const fixed = promo({ id: "promo1", code: "BIG", kind: "FIXED", amountValue: 3000 })
    const container = fakeContainer({ promos: { listAll: async () => [fixed] } as any })
    const result = await quoteCheckout(container, guest, { ...input, promoCode: "BIG" }, deps)
    expect(result).toEqual({ ok: false, error: "promo-allocation" })
  })

  it("returns promo-allocation when total is not positive", async () => {
    // price 11000, cost 10000, cap 1000, fixed amount 1000 => total 10000? No, that's positive.
    // Need total <= 0: price 10000, cost 10000, cap 0 - can't allocate 1. Use price==cost, amount 0 is invalid promo? 
    // Instead construct: price 1000, cost 1000, cap 0 impossible for amount>0. Better: make discount equal price via override not possible.
    // Use amount equal to cap where price==amount? price 10000 cost 9000 cap 1000 amount 1000 => total 9000.
    // For total <= 0, need discount >= price. cap is price-cost so discount <= price-cost < price when cost>0. total <=0 impossible if cost>0.
    // If cost==0, cap==price, amount==price => total 0.
    const zeroCostItem = product({ id: "p1", distributorId: "d1", name: "Free", cost: money(0, "USD"), game: "mlbb" })
    const fixed = promo({ id: "promo1", code: "FREE", kind: "FIXED", amountValue: 12000 })
    const container = fakeContainer({
      products: { listActive: async () => [zeroCostItem] } as any,
      sellPrices: { listByProduct: async () => defaultConfirmedPrices("p1", 12000, 0) } as any,
      promos: { listAll: async () => [fixed] } as any,
    })
    const result = await quoteCheckout(container, guest, { ...input, promoCode: "FREE" }, deps)
    expect(result).toEqual({ ok: false, error: "promo-allocation" })
  })

  it("returns game error on mixed-game cart", async () => {
    const other = product({ id: "p3", distributorId: "d1", name: "x", cost: money(10000, "USD"), game: "pubg" })
    const container = fakeContainer({
      products: { listActive: async () => [item, other] } as any,
      sellPrices: { listByProduct: async (productId: string) => defaultConfirmedPrices(productId, 12000, 10000) } as any,
    })
    const result = await planCheckout(container, guest, {
      ...input,
      items: [{ productId: "p1", quantity: 1 }, { productId: "p3", quantity: 1 }],
    }, deps)
    expect(result).toEqual({ ok: false, error: "game", item: "p3" })
  })

  it("plans guest checkout with the resolved line client id", async () => {
    const result = await planCheckout(fakeContainer(), guest, input, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.clientId).toBeTruthy()
    expect(result.plan.clientId).toBe("id")
    expect(result.plan.clientId).toBe(result.plan.drafts[0].input.client.id)
  })

  it("totals equal the sum of lines", async () => {
    const fixed = promo({ id: "promo1", code: "SAVE", kind: "FIXED", amountValue: 500 })
    const container = fakeContainer({ promos: { listAll: async () => [fixed] } as any })
    const result = await quoteCheckout(container, guest, {
      ...input,
      items: [{ productId: "p1", quantity: 2 }, { productId: "p2", quantity: 1 }],
      promoCode: "SAVE",
    }, deps)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.quote.subtotalValue).toBe(result.quote.items.reduce((s, i) => s + i.unitPriceValue * i.quantity, 0))
    expect(result.quote.discountValue).toBe(result.quote.items.reduce((s, i) => s + i.discountValue, 0))
    expect(result.quote.totalValue).toBe(result.quote.items.reduce((s, i) => s + i.lineTotalValue, 0))
    expect(result.quote.orderCount).toBe(result.quote.items.reduce((s, i) => s + i.orderCount, 0))
  })
})
