import { describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import type { Order } from "@/ordering"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { apply, defaultLevelsFor, levelsToCurve, order, player, resolveMarkupPercent } from "@/ordering"
import { money } from "@/shared/money"
import { payment } from "@/payments"
import { POLICY_VERSION } from "@/shared/legal"
import { coinsForUsdValue } from "@/treasury"
import { createPayWithCoins } from "@/payments"
import { priceWithPricing } from "./pricing"
import { checkout, type CheckoutInput } from "./checkout"

const item = product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" })
const buyer = client("c1")

// sellPriceAmounts(cost=10000, reservePercent=1000 => 1000, profitPercent => ceil-marked - cost)
// priceValue=12000 => profit 1000 => profitPercent 1000 (10%)
const confirmedRow = (levelKey: string, priceValue = 12000) => {
  const profitValue = priceValue - 10000 - 1000
  // cost 10000, reservePercent 1000 (10%) => reserve 1000. markedPriceValue(cost, p)=ceil(cost*(10000+p)/10000) to cent.
  // 12000: p=1000 profit 1000. 13000: p=2000 profit 2000. 12500: p=1500 profit 1500. 11000: p=0 profit 0.
  const profitPercent = profitValue
  return {
    productId: "p1",
    levelKey,
    reservePercent: 1000,
    profitPercent,
    currency: "USD",
    confirmedAt: "2026-01-01T00:00:00.000Z",
  }
}
const defaultConfirmedPrices = ["epic", "mythic", "immortal", "level_0", "level_1"].map((key) => confirmedRow(key))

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

const input: CheckoutInput = {
  productId: "p1",
  method: "egp",
  profileId: "",
  userId: "1",
  serverId: "2",
  promoCode: "",
  locale: "en",
  termsAccepted: true,
}

const guest = { accountId: null, clientId: null }
const member = { accountId: "a1", clientId: "c1" }
const now = new Date("2026-11-06T00:00:00.000Z")

function fakeContainer(overrides: Partial<Container> = {}): Container {
  let currentOrder: Order = created
  const overrideOrders = (overrides as any).orders

  const baseOrders = {
    update: async (o: Order, _expectedStatus?: any) => { currentOrder = o; if (overrideOrders?.update) return overrideOrders.update(o, _expectedStatus) },
    save: async (o: Order) => { currentOrder = o; if (overrideOrders?.save) return overrideOrders.save(o) },
    findById: async (id: string) => { if (id === currentOrder.id) return currentOrder; if (overrideOrders?.findById) return overrideOrders.findById(id); return null },
    findByToken: async (token: string) => { if (overrideOrders?.findByToken) return overrideOrders.findByToken(token); return currentOrder.token === token ? currentOrder : null },
    listRecent: async () => (overrideOrders?.listRecent ? overrideOrders.listRecent() : []),
    listByClient: async (...args: any[]) => (overrideOrders?.listByClient ? overrideOrders.listByClient(...args) : []),
    countByClient: async (...args: any[]) => (overrideOrders?.countByClient ? overrideOrders.countByClient(...args) : 0),
    findByDistributorOrderId: async (...args: any[]) => (overrideOrders?.findByDistributorOrderId ? overrideOrders.findByDistributorOrderId(...args) : null),
    listByStatus: async (...args: any[]) => (overrideOrders?.listByStatus ? overrideOrders.listByStatus(...args) : []),
    search: async (...args: any[]) => (overrideOrders?.search ? overrideOrders.search(...args) : { rows: [], total: 0 }),
    sumCoinsChargedSince: async (...args: any[]) => (overrideOrders?.sumCoinsChargedSince ? overrideOrders.sumCoinsChargedSince(...args) : 0),
    summarizeByClient: async (...args: any[]) => (overrideOrders?.summarizeByClient ? overrideOrders.summarizeByClient(...args) : { totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
    listFailedUnrefundedCoinOrders: async (...args: any[]) => (overrideOrders?.listFailedUnrefundedCoinOrders ? overrideOrders.listFailedUnrefundedCoinOrders(...args) : []),
  }

  const baseSettings = (overrides as any).settings ?? { get: async () => null, set: async () => {}, delete: async () => {}, all: async () => ({}) }

  const defaultPlaceOrder = async (args: any) => {
    const cv = args?.coinValue ?? created.coinValue
    let price = created.price
    if (args?.confirmedSellPrice) {
      price = money(args.confirmedSellPrice.priceValue, args.confirmedSellPrice.currency)
      } else if (args?.product && args?.markup) {
        if (args.pricing) {
          price = priceWithPricing({ product: args.product, resolvedPercent: args.markup.percent, markupLayer: args.pricing.layer, formula: args.pricing.formula, guardPercent: args.pricing.guardPercent, maxEffectivePercent: args.pricing.maxEffectivePercent, wacEgpValue: 4850, coinValue: cv }).price
        } else {
          price = { ...args.product.cost, value: Math.ceil(args.product.cost.value * (1 + args.markup.percent / 10000)) } as any
        }
      }
    const confirmed = args?.confirmedSellPrice ?? null
    const o = Object.freeze({
      ...created,
      price,
      coinValue: cv,
      markupPercent: args?.markup?.percent ?? created.markupPercent,
      profileId: args?.profileId ?? created.profileId,
      termsVersion: args?.termsVersion ?? created.termsVersion ?? null,
      termsAcceptedAt: args?.termsAcceptedAt ?? created.termsAcceptedAt ?? null,
      sellPriceLevelKey: confirmed?.levelKey ?? null,
      reserveShareValue: confirmed?.reserveValue ?? null,
      profitShareValue: confirmed?.profitValue ?? null,
      otherValue: confirmed === null ? null : confirmed.priceValue - args.product.cost.value - confirmed.reserveValue - confirmed.profitValue,
    })
    currentOrder = o
    return { order: o, promoError: null as "unknown" | "inactive" | "expired" | "exhausted" | null }
  }

  const base: any = {
    paymentProviderAvailable: async () => true,
    gatewaySettings: async () => ({ card: true, wallet: true, crypto: true, coins: true, fulfilmentEnabled: true }),
    products: { listActive: async () => [item], listAll: async () => [item], findByIds: async () => [], upsertMany: async () => {}, deactivateExcept: async () => 0, appendCostHistory: async () => {} },
    gamingProfiles: { listByAccount: async () => [], findByClientAndPlayer: async () => null, add: async (value: any) => ({ id: value.id, clientId: value.clientId, accountId: value.accountId ?? null, userId: value.userId, serverId: value.serverId, game: value.game, playerName: value.playerName ?? null, createdAt: null }), remove: async () => {} },
    distributor: { checkPlayer: async () => ({ valid: true, name: "Player" }), placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }), getBalance: async () => ({ balanceValue: 999999990}) },
    coinSupply: { totalCoins: async () => 0 },
    treasury: { snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 0 }) },
    clients: { findById: async () => buyer, save: async () => {} },
    settings: baseSettings,
    productPricing: { get: async () => null, set: async () => {} },
    p2pRate: { read: async () => null },
    promos: { listAll: async () => [], create: async () => {}, setActive: async () => {}, redeem: async () => ({ ok: false as const, reason: "unknown" as const }),
      redeemForCheckout: async () => ({ ok: false as const, reason: "unknown" as const }) },
    placeOrder: defaultPlaceOrder,
    requestOrderPayment: async ({ orderId }: { orderId: string } = { orderId: created.id }) => {
      const baseOrder = (await baseOrders.findById(orderId)) ?? currentOrder
      if (baseOrder.status !== "CREATED") throw new Error(`Cannot request payment for an order in ${baseOrder.status}`)
      if (baseOrder.coinValue === null) throw new Error("Cannot request payment for an order with no coin value")
      const baseApplied = apply(baseOrder, "REQUEST_PAYMENT")
      const coinsConsumed = coinsForUsdValue(baseApplied.price.value, baseOrder.coinValue)
      const next = Object.freeze({ ...baseApplied, coinsConsumed })
      await baseOrders.update(next)
      return next
    },
    orders: baseOrders,
    activity: { sumQualifiedVolumeSince: async () => 0 },
    sellPrices: { listByProduct: async () => [], get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} },
    wallets: { debit: async () => true, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce: async () => "debited" as const, creditOnce: async () => "credited" as const },
    payments: { save: async () => {}, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} },
    productReserves: { totalBalance: async () => 0 },
    startPayment: async (args: { order: Order; provider: "PAYMOB" | "CRYPTO" | "COINS"; returnUrl: string }) => ({ payment: payment({ id: "pay", orderId: args.order.id, provider: args.provider as any, providerReference: "ref", amount: args.order.price, status: "PENDING" }), redirectUrl: "/checkout/fake/ref" }),
    confirmPayment: async () => null,
    fulfilOrder: async (value: Order) => value,
    syncCatalogue: async () => ({ synced: 0, deactivated: 0 }),
    alerts: { append: async () => ({ id: "a", kind: "k", message: "m", createdAt: "now" }), listRecent: async () => [] },
    checkPrice: async () => ({ status: "ok" as const }),
    syncFulfilment: async () => null,
    accounts: {} as never,
    ...overrides,
  }

  base.placeOrder = async (...args: any[]) => {
    const fn = (overrides as any).placeOrder ?? defaultPlaceOrder
    const r = await fn(...args)
    if (r?.order) currentOrder = r.order
    return r
  }
  base.orders = baseOrders
  base.payWithCoins = (overrides as any).payWithCoins ?? createPayWithCoins({ orders: base.orders as any, wallets: base.wallets as any, payments: base.payments as any, newId: () => "id" })

  return base as unknown as Container
}

const deps = { newId: () => "id", now: () => now }
const curve = JSON.stringify({ breakpoints: [{ coins: 0, percent: 2000 }, { coins: 10000, percent: 1000 }] })

describe("checkout", () => {
  it("rejects an unknown product", async () => {
    const container = fakeContainer({
      products: {
        listActive: async () => [],
        listAll: async () => [],
        findByIds: async () => [],
        upsertMany: async (products: readonly import("@/catalogue").Product[]) => [...products],
        deactivateExcept: async () => 0,
        appendCostHistory: async () => {},
      },
    })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "product" })
  })

  it("rejects an empty player id before calling the distributor", async () => {
    const checkPlayer = vi.fn(async () => ({ valid: true, name: "Player" }))
    const container = fakeContainer({ distributor: { checkPlayer, placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }), getBalance: async () => ({ balanceValue: 0}) } })
    expect(await checkout(container, guest, { ...input, userId: "" }, deps)).toEqual({ ok: false, error: "player" })
    expect(checkPlayer).not.toHaveBeenCalled()
  })

  it("rejects a player the distributor cannot verify", async () => {
    const container = fakeContainer({ distributor: { checkPlayer: async () => ({ valid: false, name: null }), placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }), getBalance: async () => ({ balanceValue: 0}) } })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "player" })
  })

  it("reports an unknown promo code", async () => {
    expect(await checkout(fakeContainer(), guest, { ...input, promoCode: "NOPE" }, deps)).toEqual({ ok: false, error: "promo-unknown" })
  })

  it("requires a login before paying with coins", async () => {
    expect(await checkout(fakeContainer(), guest, { ...input, method: "coins" }, deps)).toEqual({ ok: false, error: "login" })
  })

  it("reports insufficient coins", async () => {
    const container = fakeContainer({ wallets: { debit: async () => false, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce: async () => "insufficient" as const, creditOnce: async () => "credited" as const } })
    expect(await checkout(container, member, { ...input, method: "coins" }, deps)).toEqual({ ok: false, error: "coins" })
  })

  it("rejects when terms are not accepted", async () => {
    const placeOrder = vi.fn(async () => ({ order: { ...created, profileId: "prof-created" }, promoError: null as null }))
    const container = fakeContainer({ placeOrder })
    expect(await checkout(container, guest, { ...input, termsAccepted: false }, deps)).toEqual({ ok: false, error: "terms" })
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("stamps termsVersion and termsAcceptedAt from server", async () => {
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, profileId: args.profileId }, promoError: null as null }))
    const fixedNow = new Date("2026-11-11T10:00:00.000Z")
    const container = fakeContainer({ placeOrder })
    await checkout(container, guest, { ...input, termsAccepted: true }, { ...deps, now: () => fixedNow })
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ termsVersion: POLICY_VERSION, termsAcceptedAt: fixedNow.toISOString(), profileId: expect.any(String) }))
  })

  it("pays with coins, records the payment and fulfils without any fake-fulfilment flag", async () => {
    const update = vi.fn(async () => {})
    const save = vi.fn(async () => {})
    const fulfil = vi.fn(async (value: Order) => value)
    const debitOnce = vi.fn(async () => "debited" as const)
    const container = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices, get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} },
      orders: { update, save: async () => {}, findById: async () => created, findByToken: async () => created, listRecent: async () => [], listByClient: async () => [], countByClient: async () => 0, findByDistributorOrderId: async () => null, listByStatus: async () => [], search: async () => ({ rows: [], total: 0 }), sumCoinsChargedSince: async () => 0, summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), listFailedUnrefundedCoinOrders: async () => [] } as any,
      wallets: { debit: async () => true, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce, creditOnce: async () => "credited" as const },
      payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} },
      fulfilOrder: fulfil,
    })
    const result = await checkout(container, member, { ...input, method: "coins" }, { newId: () => "id" })
    expect(result).toEqual({ ok: true, redirectUrl: "/order/t1" })
    expect(debitOnce).toHaveBeenCalledWith("c1", 1200, "order:o1")
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ provider: "COINS", status: "PAID", providerReference: "coins:o1" }))
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "PAID", coinsCharged: 1200, coinsConsumed: 1200 }), expect.anything())
    expect(fulfil).toHaveBeenCalledWith(expect.objectContaining({ status: "PAID" }))
  })

  it("pays with coins using coin index value", async () => {
    const update = vi.fn(async () => {})
    const save = vi.fn(async () => {})
    const fulfil = vi.fn(async (value: Order) => value)
    const debitOnce = vi.fn(async () => "debited" as const)
    const container = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices, get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} },
      settings: { get: async (key: string) => (key === "coin:index_micro" ? "1000000" : null), set: async () => {}, delete: async () => {}, all: async () => ({}) },
      orders: { update, save: async () => {}, findById: async () => created, findByToken: async () => created, listRecent: async () => [], listByClient: async () => [], countByClient: async () => 0, findByDistributorOrderId: async () => null, listByStatus: async () => [], search: async () => ({ rows: [], total: 0 }), sumCoinsChargedSince: async () => 0, summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), listFailedUnrefundedCoinOrders: async () => [] } as any,
      wallets: { debit: async () => true, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce, creditOnce: async () => "credited" as const },
      payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} },
      fulfilOrder: fulfil,
    })
    const result = await checkout(container, member, { ...input, method: "coins" }, { newId: () => "id" })
    expect(result).toEqual({ ok: true, redirectUrl: "/order/t1" })
    expect(debitOnce).toHaveBeenCalledWith("c1", 1200, "order:o1")
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "PAID", coinsCharged: 1200, coinsConsumed: 1200 }), expect.anything())
  })

  it("returns ok when coin fulfilment fails after payment writes", async () => {
    const update = vi.fn(async () => {})
    const save = vi.fn(async () => {})
    const debitOnce = vi.fn(async () => "debited" as const)
    const fulfil = vi.fn(async () => {
      throw new Error("boom")
    })
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})

    const container = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices, get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} },
      orders: {
        update,
        save: async () => {},
        findById: async () => created,
        findByToken: async () => created,
        listRecent: async () => [],
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        listFailedUnrefundedCoinOrders: async () => [],
      },
      wallets: {
        debit: async () => true,
        credit: async () => ({ clientId: "c1", coinBalance: 0 }),
        getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }),
        listEntries: async () => [],
        findEntryByReference: async () => null,
        reverseDebit: async () => {},
        debitOnce,
        creditOnce: async () => "credited" as const,
      },
      payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} },
      fulfilOrder: fulfil as never,
    })

    const result = await checkout(container, member, { ...input, method: "coins" }, { newId: () => "id" })

    expect(result).toEqual({ ok: true, redirectUrl: "/order/t1" })
    expect(debitOnce).toHaveBeenCalledWith("c1", 1200, "order:o1")
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "COINS", status: "PAID", providerReference: "coins:o1" }),
    )
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "PAID", coinsCharged: 1200, coinsConsumed: 1200 }), expect.anything())
    expect(fulfil).toHaveBeenCalledWith(expect.objectContaining({ status: "PAID" }))
    expect(consoleError).toHaveBeenCalledWith("coins fulfilment failed", expect.any(Error))

    consoleError.mockRestore()
  })

  it("starts an PAYMOB payment for the egp method", async () => {
    const startPayment = vi.fn(async (args: { order: Order; provider: string; returnUrl: string }) => ({ payment: payment({ id: "pay", orderId: args.order.id, provider: "PAYMOB", providerReference: "ref", amount: args.order.price, status: "PENDING" }), redirectUrl: "/checkout/fake/ref" }))
    const container = fakeContainer({ startPayment: startPayment as never })
    const result = await checkout(container, guest, input, deps)
    expect(result).toEqual({ ok: true, redirectUrl: "/checkout/fake/ref" })
    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ provider: "PAYMOB", returnUrl: "/order/t1" }))
  })

  it("starts a CRYPTO payment for the usdt method", async () => {
    const startPayment = vi.fn(async (args: { order: Order; provider: string; returnUrl: string }) => ({ payment: payment({ id: "pay", orderId: args.order.id, provider: "CRYPTO", providerReference: "ref", amount: args.order.price, status: "PENDING" }), redirectUrl: "/checkout/fake/ref" }))
    const container = fakeContainer({ startPayment: startPayment as never })
    await checkout(container, guest, { ...input, method: "usdt" }, deps)
    expect(startPayment).toHaveBeenCalledWith(expect.objectContaining({ provider: "CRYPTO" }))
  })

  it("rejects coins checkout when coins gateway is disabled and does not debit", async () => {
    const debitOnce = vi.fn(async () => "debited" as const)
    const save = vi.fn(async () => {})
    const container = fakeContainer({ gatewaySettings: async () => ({ card: true, wallet: true, crypto: true, coins: false, fulfilmentEnabled: true }), wallets: { debit: async () => true, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce, creditOnce: async () => "credited" as const }, payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} } })
    expect(await checkout(container, member, { ...input, method: "coins" }, deps)).toEqual({ ok: false, error: "payment" })
    expect(debitOnce).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })

  it("rejects usdt checkout when crypto gateway is disabled and does not start payment", async () => {
    const startPayment = vi.fn(async () => ({ payment: {} as never, redirectUrl: "/x" }))
    const container = fakeContainer({ gatewaySettings: async () => ({ card: true, wallet: true, crypto: false, coins: true, fulfilmentEnabled: true }), startPayment: startPayment as never })
    expect(await checkout(container, guest, { ...input, method: "usdt" }, deps)).toEqual({ ok: false, error: "payment" })
    expect(startPayment).not.toHaveBeenCalled()
  })

  it("returns payment error and creates no order when provider is unavailable", async () => {
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const container = fakeContainer({ paymentProviderAvailable: async () => false, placeOrder: placeOrder as never })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "payment" })
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("returns payment error with order link when startPayment throws and persists the order", async () => {
    const update = vi.fn(async () => {})
    const container = fakeContainer({ orders: { update, save: async () => {}, findById: async () => created, findByToken: async () => created, listRecent: async () => [], listByClient: async () => [], countByClient: async () => 0, findByDistributorOrderId: async () => null, listByStatus: async () => [], search: async () => ({ rows: [], total: 0 }), sumCoinsChargedSince: async () => 0, summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), listFailedUnrefundedCoinOrders: async () => [] } as any, startPayment: async () => { throw new Error("boom") } })
    const result = await checkout(container, guest, input, deps)
    expect(result).toEqual({ ok: false, error: "payment", redirectUrl: "/order/t1" })
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "AWAITING_PAYMENT" }), undefined)
  })

  it("creates and passes a profile for a signed-in new player", async () => {
    const add = vi.fn(async (value: any) => ({ id: "prof-new", clientId: value.clientId, accountId: value.accountId, userId: value.userId, serverId: value.serverId, game: value.game, playerName: value.playerName ?? null, createdAt: null }))
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, profileId: args.profileId }, promoError: null as null }))
    const container = fakeContainer({ gamingProfiles: { listByAccount: async () => [], findByClientAndPlayer: async () => null, listByClient: async () => [], add, remove: async () => {} }, placeOrder: placeOrder as never })
    await checkout(container, member, input, deps)
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ id: "id", clientId: "c1", accountId: "a1", game: "mlbb", userId: "1", serverId: "2", playerName: "Player" }))
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ profileId: "prof-new" }))
  })

  it("creates and passes a profile for a guest with anonymous buyer", async () => {
    const add = vi.fn(async (value: any) => ({ id: "prof-guest", clientId: value.clientId, accountId: value.accountId, userId: value.userId, serverId: value.serverId, game: value.game, playerName: value.playerName ?? null, createdAt: null }))
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, profileId: args.profileId }, promoError: null as null }))
    const container = fakeContainer({ gamingProfiles: { listByAccount: async () => [], findByClientAndPlayer: async () => null, listByClient: async () => [], add, remove: async () => {} }, clients: { findById: async () => null, save: async () => {} }, placeOrder: placeOrder as never })
    await checkout(container, guest, input, deps)
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ id: "id", clientId: "id", accountId: null, game: "mlbb", userId: "1", serverId: "2", playerName: "Player" }))
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ profileId: "prof-guest" }))
  })

  it("passes existing selected profile id and does not create a duplicate", async () => {
    const add = vi.fn(async (value: any) => ({ id: "new", ...value, playerName: value.playerName ?? null, createdAt: null }))
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, profileId: args.profileId }, promoError: null as null }))
    const saved = { id: "p-saved", clientId: "c1", accountId: "a1", userId: "9", serverId: "8", game: "mlbb", playerName: "Saved", createdAt: null }
    const container = fakeContainer({ gamingProfiles: { listByAccount: async () => [saved], findByClientAndPlayer: async () => null, listByClient: async () => [saved], add, remove: async () => {} }, placeOrder: placeOrder as never })
    await checkout(container, member, { ...input, profileId: "p-saved" }, deps)
    expect(add).not.toHaveBeenCalled()
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ profileId: "p-saved" }))
  })

  it("blocks with level-price when sell prices are configured but the buyer's level has no confirmed row", async () => {
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const container = fakeContainer({ sellPrices: { listByProduct: async () => [confirmedRow("mythic")], get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} }, placeOrder: placeOrder as never })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "level-price" })
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("blocks with level-price when the buyer's level has no confirmed row", async () => {
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const container = fakeContainer({ sellPrices: { listByProduct: async () => [confirmedRow("mythic"), confirmedRow("immortal")], get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} }, placeOrder: placeOrder as never })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "level-price" })
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("charges the confirmed level price and snapshots the partitions", async () => {
    const placeOrder = vi.fn(async (args: any) => ({ order: Object.freeze({ ...created, price: money(args.confirmedSellPrice.priceValue, args.confirmedSellPrice.currency), coinValue: args.coinValue, markupPercent: args.markup.percent, sellPriceLevelKey: args.confirmedSellPrice.levelKey, reserveShareValue: args.confirmedSellPrice.reserveValue, profitShareValue: args.confirmedSellPrice.profitValue, otherValue: args.confirmedSellPrice.priceValue - args.product.cost.value - args.confirmedSellPrice.reserveValue - args.confirmedSellPrice.profitValue }), promoError: null }))
    const container = fakeContainer({ sellPrices: { listByProduct: async () => [confirmedRow("epic", 13000), confirmedRow("mythic", 12500), confirmedRow("immortal", 11000)], get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} }, placeOrder: placeOrder as never })
    const result = await checkout(container, guest, input, deps)
    expect(result).toEqual({ ok: true, redirectUrl: "/checkout/fake/ref" })
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ confirmedSellPrice: { levelKey: "epic", priceValue: 13000, reserveValue: 1000, profitValue: 2000, currency: "USD" }, pricing: expect.objectContaining({ formula: expect.anything(), guardPercent: expect.any(Number), maxEffectivePercent: expect.any(Number) }) }))
  })

  it("returns unavailable for an unbuyable product before player validation, order creation, coin debit, or payment", async () => {
    const checkPlayer = vi.fn(async () => ({ valid: true, name: "Player" }))
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const debitOnce = vi.fn(async () => "debited" as const)
    const startPayment = vi.fn(async () => ({ payment: {} as never, redirectUrl: "/x" }))
    const save = vi.fn(async () => {})
    const container = fakeContainer({ distributor: { checkPlayer, placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }), getBalance: vi.fn(async () => ({ balanceValue: 999999990})) }, treasury: { snapshot: async () => ({ usdtValue: 1000, basisEgpValue: 0, wacEgpValue: 0 }) } as unknown as Container["treasury"], placeOrder: placeOrder as never, wallets: { debit: async () => true, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce, creditOnce: async () => "credited" as const }, payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} }, startPayment: startPayment as never })
    expect(await checkout(container, member, { ...input, method: "egp" }, deps)).toEqual({ ok: false, error: "unavailable" })
    expect(checkPlayer).not.toHaveBeenCalled()
    expect(placeOrder).not.toHaveBeenCalled()
    expect(debitOnce).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
    expect(startPayment).not.toHaveBeenCalled()
  })

  it("blocks direct-pay checkout when reserved coins reduce available below cost, even though recorded covers it", async () => {
    const checkPlayer = vi.fn(async () => ({ valid: true, name: "Player" }))
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const startPayment = vi.fn(async () => ({ payment: {} as never, redirectUrl: "/x" }))
    const container = fakeContainer({ distributor: { checkPlayer, placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }), getBalance: async () => ({ balanceValue: 999999990}) }, treasury: { snapshot: async () => ({ usdtValue: 150000, basisEgpValue: 0, wacEgpValue: 0 }) } as unknown as Container["treasury"], coinSupply: { totalCoins: async () => 14500 }, placeOrder: placeOrder as never, startPayment: startPayment as never })
    expect(await checkout(container, guest, { ...input, method: "egp" }, deps)).toEqual({ ok: false, error: "unavailable" })
    expect(checkPlayer).not.toHaveBeenCalled()
    expect(placeOrder).not.toHaveBeenCalled()
    expect(startPayment).not.toHaveBeenCalled()
  })

  it("blocks direct-pay checkout when per-product reserve buckets reduce sellable amount below cost", async () => {
    const checkPlayer = vi.fn(async () => ({ valid: true, name: "Player" }))
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const startPayment = vi.fn(async () => ({ payment: {} as never, redirectUrl: "/x" }))
    const container = fakeContainer({
      distributor: {
        checkPlayer,
        placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }),
        getBalance: async () => ({ balanceValue: 999999990 }),
      },
      treasury: { snapshot: async () => ({ usdtValue: 150000, basisEgpValue: 0, wacEgpValue: 0 }) } as unknown as Container["treasury"],
      productReserves: { totalBalance: async () => 145000 } as any,
      placeOrder: placeOrder as never,
      startPayment: startPayment as never,
    })
    expect(await checkout(container, guest, { ...input, method: "egp" }, deps)).toEqual({ ok: false, error: "unavailable" })
    expect(checkPlayer).not.toHaveBeenCalled()
    expect(placeOrder).not.toHaveBeenCalled()
    expect(startPayment).not.toHaveBeenCalled()
  })

  it("returns unavailable when recorded treasury snapshot fails", async () => {
    const getBalance = vi.fn(async () => ({ balanceValue: 999999990}))
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const container = fakeContainer({ distributor: { checkPlayer: async () => ({ valid: true, name: "Player" }), placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }), getBalance }, treasury: { snapshot: async () => { throw new Error("boom") } } as unknown as Container["treasury"], placeOrder: placeOrder as never })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "unavailable" })
    expect(getBalance).not.toHaveBeenCalled()
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("allows affordable direct-pay checkout using available treasury, not live balance", async () => {
    const getBalance = vi.fn(async () => ({ balanceValue: 0}))
    const startPayment = vi.fn(async (args: { order: Order; provider: string; returnUrl: string }) => ({ payment: payment({ id: "pay", orderId: args.order.id, provider: "PAYMOB", providerReference: "ref", amount: args.order.price, status: "PENDING" }), redirectUrl: "/checkout/fake/ref" }))
    const container = fakeContainer({ distributor: { checkPlayer: async () => ({ valid: true, name: "Player" }), placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }), getBalance }, treasury: { snapshot: async () => ({ usdtValue: 100000, basisEgpValue: 0, wacEgpValue: 0 }) } as unknown as Container["treasury"], startPayment: startPayment as never })
    expect(await checkout(container, guest, { ...input, method: "egp" }, deps)).toEqual({ ok: true, redirectUrl: "/checkout/fake/ref" })
    expect(startPayment).toHaveBeenCalledTimes(1)
  })

  it("surfaces a promo rejection from the order use case", async () => {
    const update = vi.fn(async () => {})
    const container = fakeContainer({ placeOrder: async () => ({ order: created, promoError: "expired" as const }), orders: { update, save: async () => {}, findById: async () => created, findByToken: async () => created, listRecent: async () => [], listByClient: async () => [], countByClient: async () => 0, findByDistributorOrderId: async () => null, listByStatus: async () => [], search: async () => ({ rows: [], total: 0 }), sumCoinsChargedSince: async () => 0, summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), listFailedUnrefundedCoinOrders: async () => [] } as any })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "promo-expired" })
  })

  it("proceeds when price check is ok", async () => {
    const checkPrice = vi.fn(async () => ({ status: "ok" as const }))
    const container = fakeContainer({ checkPrice: checkPrice as never })
    const result = await checkout(container, guest, input, deps)
    expect(result).toEqual({ ok: true, redirectUrl: "/checkout/fake/ref" })
    expect(checkPrice).toHaveBeenCalled()
  })

  it("returns price error when price check is held and leaves fakes untouched", async () => {
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const debitOnce = vi.fn(async () => "debited" as const)
    const save = vi.fn(async () => {})
    const container = fakeContainer({ checkPrice: async () => ({ status: "held" as const, driftPercent: 300 }), placeOrder, wallets: { debit: async () => true, credit: async () => ({ clientId: "c1", coinBalance: 0 }), getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [], findEntryByReference: async () => null, reverseDebit: async () => {}, debitOnce, creditOnce: async () => "credited" as const }, payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} } })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "price" })
    expect(placeOrder).not.toHaveBeenCalled()
    expect(debitOnce).not.toHaveBeenCalled()
    expect(save).not.toHaveBeenCalled()
  })

  it("returns price error when price check is stale and leaves fakes untouched", async () => {
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as null }))
    const container = fakeContainer({ checkPrice: async () => ({ status: "stale" as const }), placeOrder })
    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "price" })
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("charges a price derived from VIP curve consumption", async () => {
    const sumQualifiedVolumeSince = vi.fn(async () => 5000)
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, markupPercent: 1500, profileId: args.profileId }, promoError: null as null }))
    const container = fakeContainer({ settings: { get: async (key: string) => (key === "markup:vip:mlbb" ? curve : null), set: async () => {}, delete: async () => {}, all: async () => ({}) }, activity: { sumQualifiedVolumeSince }, placeOrder: placeOrder as never })
    await checkout(container, member, input, deps)
    expect(sumQualifiedVolumeSince).toHaveBeenCalledWith("c1", new Date("2026-10-07T00:00:00.000Z"))
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ markup: { percent: 1500 } }))
  })

  it("per-client override wins over the curve for that client only", async () => {
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, markupPercent: 500, profileId: args.profileId }, promoError: null as null }))
    const container = fakeContainer({ settings: { get: async (key: string) => { if (key === "markup:override:c1") return JSON.stringify({ percent: 500, updatedAt: "2026-11-01T00:00:00Z" }); if (key === "markup:vip:mlbb") return curve; return null }, set: async () => {}, delete: async () => {}, all: async () => ({}) }, activity: { sumQualifiedVolumeSince: async () => 5000 }, placeOrder: placeOrder as never })
    await checkout(container, member, input, deps)
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ markup: { percent: 500 } }))
  })

  it("guest checkout uses base markup and does not query consumption", async () => {
    const sumQualifiedVolumeSince = vi.fn(async () => 9999)
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, profileId: args.profileId }, promoError: null as null }))
    const container = fakeContainer({ settings: { get: async (key: string) => (key === "markup:vip:mlbb" ? curve : null), set: async () => {}, delete: async () => {}, all: async () => ({}) }, activity: { sumQualifiedVolumeSince }, placeOrder: placeOrder as never })
    await checkout(container, guest, input, deps)
    expect(sumQualifiedVolumeSince).not.toHaveBeenCalled()
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ markup: { percent: 2000 } }))
  })

  it("derives the markup from the legacy base via default levels when no curve is configured", async () => {
    const expectedMarkup = resolveMarkupPercent(levelsToCurve(defaultLevelsFor(3000)), 999999)
    const placeOrder = vi.fn(async (args: any) => ({ order: { ...created, markupPercent: expectedMarkup, profileId: args.profileId }, promoError: null as null }))
    const container = fakeContainer({ settings: { get: async (key: string) => (key === "markup:topup_client:mlbb" ? "3000" : null), set: async () => {}, delete: async () => {}, all: async () => ({}) }, activity: { sumQualifiedVolumeSince: async () => 999999 }, placeOrder: placeOrder as never })
    await checkout(container, member, input, deps)
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ markup: { percent: expectedMarkup } }))
  })

  it("does not apply coverage guard to coins method", async () => {
    const save = vi.fn(async () => {})
    const fulfil = vi.fn(async (value: Order) => value)
    const debitOnce = vi.fn(async () => "debited" as const)
    const container = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices, get: async () => null, replaceAll: async () => {}, deleteForProduct: async () => {} },
      distributor: {
        checkPlayer: async () => ({ valid: true, name: "Player" }),
        placeOrder: async () => ({ distributorOrderId: "d1", status: "PENDING" }),
        getOrder: async () => ({ distributorOrderId: "d1", status: "COMPLETED" }),
        getBalance: async () => ({ balanceValue: 0 }),
      },
      coinSupply: { totalCoins: async () => 999999 },
      settings: { get: async () => null, set: async () => {}, delete: async () => {}, all: async () => ({}) },
      orders: {
        update: vi.fn(async () => {}),
        save: async () => {},
        findById: async () => created,
        findByToken: async () => created,
        listRecent: async () => [],
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        listFailedUnrefundedCoinOrders: async () => [],
      },
      wallets: {
        debit: async () => true,
        credit: async () => ({ clientId: "c1", coinBalance: 0 }),
        getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }),
        listEntries: async () => [],
        findEntryByReference: async () => null,
        reverseDebit: async () => {},
        debitOnce,
        creditOnce: async () => "credited" as const,
      },
      payments: { save, saveIfAbsent: async () => true, findByProviderReference: async () => null, findByOrderId: async () => [], findByCheckoutId: async () => null, markStatus: async () => {} },
      fulfilOrder: fulfil,
    })

    const result = await checkout(container, member, { ...input, method: "coins" }, { newId: () => "id", now: () => now })
    expect(result).toEqual({ ok: true, redirectUrl: "/order/t1" })
    expect(debitOnce).toHaveBeenCalled()
  })

  it("passes and stores coinValue snapshot", async () => {
    let placedOrder: any = created
    const placeOrder = vi.fn(async (args: any) => {
      placedOrder = { ...created, coinValue: args.coinValue as number, profileId: args.profileId, markupPercent: args.markup.percent }
      return { order: placedOrder, promoError: null }
    })
    const update = vi.fn(async () => {})
    const container = fakeContainer({
      settings: { get: async (key: string) => (key === "coin:index_micro" ? "2500000" : null), set: async () => {}, delete: async () => {}, all: async () => ({}) },
      placeOrder: placeOrder as never,
      orders: { update, save: async () => {}, findById: async () => placedOrder, findByToken: async () => created, listRecent: async () => [], listByClient: async () => [], countByClient: async () => 0, findByDistributorOrderId: async () => null, listByStatus: async () => [], search: async () => ({ rows: [], total: 0 }), sumCoinsChargedSince: async () => 0, summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }), listFailedUnrefundedCoinOrders: async () => [] } as any,
    })
    await checkout(container, guest, input, deps)
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ coinValue: 3 }))
  })

  it("returns payment error and creates no order when provider is unavailable", async () => {
    const placeOrder = vi.fn(async () => ({ order: created, promoError: null as "unknown" | "inactive" | "expired" | "exhausted" | null }))
    const container = fakeContainer({
      paymentProviderAvailable: async () => false,
      placeOrder: placeOrder as never,
    })

    expect(await checkout(container, guest, input, deps)).toEqual({ ok: false, error: "payment" })
    expect(placeOrder).not.toHaveBeenCalled()
  })

  it("returns payment error with order link when startPayment throws and persists the order", async () => {
    const update = vi.fn(async () => {})
    const container = fakeContainer({
      orders: {
        update,
        save: async () => {},
        findById: async () => created,
        findByToken: async () => created,
        listRecent: async () => [],
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        listFailedUnrefundedCoinOrders: async () => [],
      },
      startPayment: async () => {
        throw new Error("boom")
      },
    })

    const result = await checkout(container, guest, input, deps)
    expect(result).toEqual({ ok: false, error: "payment", redirectUrl: "/order/t1" })
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "AWAITING_PAYMENT" }), undefined)
  })

  it("creates and passes a profile for a signed-in new player", async () => {
    const add = vi.fn(async (value: any) => ({
      id: "prof-new",
      clientId: value.clientId,
      accountId: value.accountId,
      userId: value.userId,
      serverId: value.serverId,
      game: value.game,
      playerName: value.playerName ?? null,
      createdAt: null,
    }))
    const placeOrder = vi.fn(async (args: Record<string, unknown>) => ({ order: { ...created, profileId: args.profileId as string }, promoError: null as null }))
    const container = fakeContainer({
      gamingProfiles: { listByAccount: async () => [], findByClientAndPlayer: async () => null, listByClient: async () => [], add, remove: async () => {} },
      placeOrder: placeOrder as never,
      orders: {
        update: async () => {},
        save: async () => {},
        findById: async () => created,
        findByToken: async () => created,
        listRecent: async () => [],
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        listFailedUnrefundedCoinOrders: async () => [],
      },
    })

    await checkout(container, member, input, deps)

    expect(add).toHaveBeenCalledWith({
      id: "id",
      clientId: "c1",
      accountId: "a1",
      game: "mlbb",
      userId: "1",
      serverId: "2",
      playerName: "Player",
    })
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ profileId: "prof-new" }))
  })

  it("creates and passes a profile for a guest with anonymous buyer", async () => {
    const add = vi.fn(async (value: any) => ({
      id: "prof-guest",
      clientId: value.clientId,
      accountId: value.accountId,
      userId: value.userId,
      serverId: value.serverId,
      game: value.game,
      playerName: value.playerName ?? null,
      createdAt: null,
    }))
    const placeOrder = vi.fn(async (args: Record<string, unknown>) => ({ order: { ...created, profileId: args.profileId as string }, promoError: null as null }))
    const container = fakeContainer({
      gamingProfiles: { listByAccount: async () => [], findByClientAndPlayer: async () => null, listByClient: async () => [], add, remove: async () => {} },
      clients: { findById: async () => null, save: async () => {} },
      placeOrder: placeOrder as never,
      orders: {
        update: async () => {},
        save: async () => {},
        findById: async () => created,
        findByToken: async () => created,
        listRecent: async () => [],
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        listFailedUnrefundedCoinOrders: async () => [],
      },
    })

    await checkout(container, guest, input, deps)

    expect(add).toHaveBeenCalledWith({
      id: "id",
      clientId: "id",
      accountId: null,
      game: "mlbb",
      userId: "1",
      serverId: "2",
      playerName: "Player",
    })
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ profileId: "prof-guest" }))
  })

  it("passes existing selected profile id and does not create a duplicate", async () => {
    const add = vi.fn(async (value: any) => ({ id: "new", ...value, playerName: value.playerName ?? null, createdAt: null }))
    const placeOrder = vi.fn(async (args: Record<string, unknown>) => ({ order: { ...created, profileId: args.profileId as string }, promoError: null as null }))
    const saved = { id: "p-saved", clientId: "c1", accountId: "a1", userId: "9", serverId: "8", game: "mlbb", playerName: "Saved", createdAt: null }
    const container = fakeContainer({
      gamingProfiles: { listByAccount: async () => [saved], findByClientAndPlayer: async () => null, listByClient: async () => [], add, remove: async () => {} },
      placeOrder: placeOrder as never,
      orders: {
        update: async () => {},
        save: async () => {},
        findById: async () => created,
        findByToken: async () => created,
        listRecent: async () => [],
        listByClient: async () => [],
        countByClient: async () => 0,
        findByDistributorOrderId: async () => null,
        listByStatus: async () => [],
        search: async () => ({ rows: [], total: 0 }),
        sumCoinsChargedSince: async () => 0,
        summarizeByClient: async () => ({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
        summarizeByProduct: async () => ({ lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }),
        listFailedUnrefundedCoinOrders: async () => [],
      },
    })

    await checkout(container, member, { ...input, profileId: "p-saved" }, deps)

    expect(add).not.toHaveBeenCalled()
    expect(placeOrder).toHaveBeenCalledWith(expect.objectContaining({ profileId: "p-saved" }))
  })

})
