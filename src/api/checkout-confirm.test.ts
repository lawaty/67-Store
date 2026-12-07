import { describe, expect, it } from "vitest"
import type { Container } from "@/container"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { money } from "@/shared/money"
import { MAX_QUANTITY } from "@/cart/domain/cart"
import { createPlaceOrder, order, player, type Order, type OrderRepository } from "@/ordering"
import { payment, type StartCheckoutPaymentResult } from "@/payments"
import type { PromoCode, PromoRepository } from "@/promos"
import { percentFromAmount, sellPriceAmounts } from "@/shared/sell-price"
import { CHECKOUT_PAYMENT_WINDOW_MS, type Checkout } from "@/checkout/domain/checkout"
import { createCheckoutFromCart, type CheckoutCartConfirmInput } from "./checkout-confirm"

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
const guest = { accountId: null, clientId: null }
const now = new Date("2026-11-06T00:00:00.000Z")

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

const baseInput: CheckoutCartConfirmInput = {
  items: [{ productId: "p1", quantity: 1 }],
  method: "custom",
  profileId: "",
  userId: "1",
  serverId: "2",
  promoCode: "",
  locale: "en",
  termsAccepted: true,
  expectedTotalValue: 12000,
}

type TxState = {
  checkouts: any[]
  orders: any[]
  redeemCalls: any[]
  startCalls: any[]
  committed: boolean
}

function seqIds(prefix = "id") {
  let i = 0
  return () => `${prefix}-${++i}`
}

function fakeContainer(
  overrides: Partial<Container> = {},
  txOverrides: { redeemResult?: any; placeOrderFail?: boolean; startResult?: StartCheckoutPaymentResult; startThrows?: boolean; coinsResult?: StartCheckoutPaymentResult; coinsThrows?: boolean } = {},
) {
  const txState: TxState & { coinsCalls: any[] } = { checkouts: [], orders: [], redeemCalls: [], startCalls: [], coinsCalls: [], committed: false }
  const checkoutStore: Checkout[] = []

  const base: any = {
    checkouts: {
      findById: async (id: string) => checkoutStore.find((c) => c.id === id) ?? null,
      findByToken: async (token: string) => checkoutStore.find((c) => c.token === token) ?? null,
      save: async (checkout: Checkout) => {
        checkoutStore.push(checkout)
      },
    },
    startCheckoutPayment: async (input: any) => {
      txState.startCalls.push(input)
      if (txOverrides.startThrows) throw new Error("start boom")
      if (txOverrides.startResult !== undefined) return txOverrides.startResult
      const committed = await base.checkouts.findById(input.checkout.id)
      if (committed === null) throw new Error("checkout was not committed before payment start")
      return {
        ok: true as const,
        payment: payment({
          id: "pay_1",
          checkoutId: input.checkout.id,
          provider: input.provider,
          providerReference: `fake_${input.provider.toLowerCase()}_${input.checkout.id}`,
          amount: money(input.checkout.totalValue, input.checkout.currency as any),
          status: "PENDING",
        }),
        redirectUrl: `/checkout/fake/fake_${input.provider.toLowerCase()}_${input.checkout.id}`,
      }
    },
    payCheckoutWithCoins: async (input: any) => {
      txState.coinsCalls.push(input)
      if (txOverrides.coinsThrows) throw new Error("coins boom")
      if (txOverrides.coinsResult !== undefined) return txOverrides.coinsResult
      const committed = await base.checkouts.findById(input.checkout.id)
      if (committed === null) throw new Error("checkout was not committed before coins payment")
      return {
        ok: true as const,
        payment: payment({
          id: "pay_coins_1",
          checkoutId: input.checkout.id,
          provider: "COINS",
          providerReference: `coins:checkout:${input.checkout.id}`,
          amount: money(input.checkout.totalValue, input.checkout.currency as any),
          status: "PAID",
        }),
        redirectUrl: "",
      }
    },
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
    sellPrices: {
      listByProduct: async (productId: string) =>
        productId === "p1"
          ? defaultConfirmedPrices("p1", 12000, 10000, "EGP")
          : productId === "p2"
            ? defaultConfirmedPrices("p2", 24000, 20000, "EGP")
            : [],
    },
    productReserves: { totalBalance: async () => 0 },
    checkPrice: async () => ({ status: "ok" as const }),
    placeOrder: async () => {
      throw new Error("root placeOrder should not be used in confirm")
    },
    withCheckoutTransaction: async (fn: any) => {
      const stagedCheckouts: any[] = []
      const stagedOrders: any[] = []
      const stagedRedeems: any[] = []
      const tx = {
        checkouts: {
          save: async (checkout: any) => {
            stagedCheckouts.push(checkout)
          },
        },
        orders: {},
        promos: {
          redeemForCheckout: async (input: any) => {
            stagedRedeems.push(input)
            return (
              txOverrides.redeemResult ?? {
                ok: true,
                promo: promo({ id: "promo-fix", code: "SAVE", kind: "FIXED", amountValue: 1000 }),
              }
            )
          },
        },
        placeOrder: async (input: any) => {
          if (txOverrides.placeOrderFail) throw new Error("place failed")
          const discountValue = input.allocatedPromo?.discountValue ?? 0
          const finalPriceValue = input.product.cost.value + 2000 - discountValue
          const o = order({
            id: `ord-${stagedOrders.length + 1}`,
            token: `tok-${stagedOrders.length + 1}`,
            client: input.client,
            product: input.product,
            player: input.player,
            price: money(finalPriceValue, input.product.cost.currency),
            status: "CREATED",
            coinValue: input.coinValue,
            markupPercent: input.markup.percent,
            profileId: input.profileId,
            checkoutId: input.checkoutId,
            discountValue,
            promoCodeId: input.allocatedPromo?.promoCodeId ?? null,
          })
          stagedOrders.push({ input, order: o })
          return { order: o, promoError: null }
        },
      }
      try {
        const result = await fn(tx)
        txState.checkouts.push(...stagedCheckouts)
        txState.orders.push(...stagedOrders)
        txState.redeemCalls.push(...stagedRedeems)
        // Commit into the base checkout repo so the payment start can load it.
        for (const checkout of stagedCheckouts) await base.checkouts.save(checkout)
        txState.committed = true
        return result
      } catch (e) {
        throw e
      }
    },
    ...overrides,
  }
  return { container: base as Container, txState }
}

describe("createCheckoutFromCart", () => {
  it("returns price_changed with new quote and writes nothing when expected total differs", async () => {
    const { container, txState } = fakeContainer()
    const result = await createCheckoutFromCart(container, guest, { ...baseInput, expectedTotalValue: 9999 }, { newId: seqIds(), now: () => now })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.status).toBe("price_changed")
    if (result.status !== "price_changed") return
    expect(result.quote.totalValue).toBe(12000)
    expect(txState.committed).toBe(false)
    expect(txState.checkouts).toHaveLength(0)
    expect(txState.orders).toHaveLength(0)
  })

  it("returns price error and writes nothing for invalid expectedTotalValue", async () => {
    const { container, txState } = fakeContainer()
    for (const expectedTotalValue of [0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      const result = await createCheckoutFromCart(container, guest, { ...baseInput, expectedTotalValue }, { newId: seqIds(), now: () => now })
      expect(result).toEqual({ ok: false, error: "price" })
    }
    expect(txState.committed).toBe(false)
    expect(txState.checkouts).toHaveLength(0)
    expect(MAX_QUANTITY).toBe(20)
  })

  it("serializes concurrent confirms for the same plan into one checkout", async () => {
    const { container, txState } = fakeContainer()
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const original = (container as any).withCheckoutTransaction
    ;(container as any).withCheckoutTransaction = async (fn: any) => {
      await gate
      return original(fn)
    }

    const first = createCheckoutFromCart(
      container,
      guest,
      { ...baseInput, expectedTotalValue: 12000 },
      { newId: seqIds("a"), now: () => now },
    )
    const second = createCheckoutFromCart(
      container,
      guest,
      { ...baseInput, expectedTotalValue: 12000 },
      { newId: seqIds("b"), now: () => now },
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    release()
    const [a, b] = await Promise.all([first, second])

    expect(a.ok && a.status === "created").toBe(true)
    expect(b.ok && b.status === "created").toBe(true)
    if (a.ok && a.status === "created" && b.ok && b.status === "created") {
      expect(b.checkoutId).toBe(a.checkoutId)
    }
    expect(txState.checkouts).toHaveLength(1)
  })

  it("creates checkout and orders in a transaction with plan totals and 60m expiry", async () => {
    const { container, txState } = fakeContainer()
    const result = await createCheckoutFromCart(container, guest, { ...baseInput, expectedTotalValue: 12000 }, { newId: seqIds(), now: () => now })

    expect(result.ok).toBe(true)
    if (!result.ok || result.status !== "created") return
    expect(txState.committed).toBe(true)
    expect(txState.checkouts).toHaveLength(1)
    const checkout = txState.checkouts[0]
    expect(checkout.clientId).toBe("id-1")
    expect(checkout.game).toBe("mlbb")
    expect(checkout.currency).toBe("EGP")
    expect(checkout.totalValue).toBe(12000)
    expect(checkout.termsVersion).toBeTruthy()
    expect(checkout.termsAcceptedAt).toEqual(now)
    expect(checkout.expiresAt).toEqual(new Date(now.getTime() + CHECKOUT_PAYMENT_WINDOW_MS))
    expect(CHECKOUT_PAYMENT_WINDOW_MS).toBe(60 * 60 * 1000)
    expect(checkout.orderIds).toHaveLength(1)
    expect(txState.orders).toHaveLength(1)
    const placed = txState.orders[0]
    expect(placed.input.checkoutId).toBe(checkout.id)
    expect(placed.order.price.value).toBe(12000)
    expect(placed.order.discountValue).toBe(0)
    expect(checkout.totalValue).toBe(txState.orders.reduce((s: number, o: any) => s + o.order.price.value, 0))
    expect(result.checkoutId).toBe(checkout.id)
    expect(result.receiptToken).toBe(checkout.token)
    expect(result.receiptToken.length).toBeGreaterThan(0)
    expect(result.orders).toEqual([{ id: placed.order.id, number: placed.order.id }])
  })

  it("does not redeem promo when no promo", async () => {
    const { container, txState } = fakeContainer()
    const result = await createCheckoutFromCart(container, guest, baseInput, { newId: seqIds(), now: () => now })
    expect(result.ok).toBe(true)
    expect(txState.redeemCalls).toHaveLength(0)
  })

  it("applies percentage promo per order, records promoCodeId/discount, redeems once", async () => {
    const pct = promo({ id: "promo-pct", code: "TEN", kind: "PERCENT", percent: 1000 })
    const { container, txState } = fakeContainer({
      promos: { listAll: async () => [pct] } as any,
      sellPrices: { listByProduct: async (productId: string) => productId === "p1" ? defaultConfirmedPrices("p1", 12000, 10000, "USD") : productId === "p2" ? defaultConfirmedPrices("p2", 24000, 20000, "USD") : [] } as any,
    })
    const result = await createCheckoutFromCart(container, guest, {
      ...baseInput,
      method: "coins",
      items: [{ productId: "p1", quantity: 2 }],
      promoCode: "TEN",
      expectedTotalValue: 21600,
    }, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    expect(txState.orders).toHaveLength(2)
    for (const o of txState.orders) {
      expect(o.input.allocatedPromo).toEqual({ promoCodeId: "promo-pct", discountValue: 1200 })
      expect(o.input.promoCode).toBeNull()
      expect(o.order.discountValue).toBe(1200)
      expect(o.order.promoCodeId).toBe("promo-pct")
      expect(o.order.price.value).toBe(10800)
    }
    expect(txState.redeemCalls).toHaveLength(1)
    expect(txState.redeemCalls[0]).toMatchObject({ code: "TEN", checkoutId: txState.checkouts[0].id, clientId: txState.checkouts[0].clientId, now: now.toISOString() })
  })

  it("allocates fixed promo per order, records promoCodeId/discount, redeems once", async () => {
    const fixed = promo({ id: "promo-fix", code: "SAVE", kind: "FIXED", amountValue: 1000 })
    const { container, txState } = fakeContainer({ promos: { listAll: async () => [fixed] } as any })
    const result = await createCheckoutFromCart(container, guest, {
      ...baseInput,
      items: [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 1 }],
      promoCode: "SAVE",
      expectedTotalValue: 35000,
    }, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    expect(txState.orders).toHaveLength(2)
    const discounts = txState.orders.map((o: any) => o.order.discountValue).sort((a: number, b: number) => a - b)
    expect(discounts).toEqual([333, 667])
    for (const o of txState.orders) {
      expect(o.order.promoCodeId).toBe("promo-fix")
      expect(o.input.promoCode).toBeNull()
      expect(o.input.allocatedPromo?.promoCodeId).toBe("promo-fix")
    }
    expect(txState.orders.reduce((s: number, o: any) => s + o.order.discountValue, 0)).toBe(1000)
    expect(txState.redeemCalls).toHaveLength(1)
    expect(txState.redeemCalls[0].code).toBe("SAVE")
  })

  it("uses plan guest client id for checkout", async () => {
    const { container, txState } = fakeContainer()
    const result = await createCheckoutFromCart(container, guest, baseInput, { newId: seqIds(), now: () => now })
    expect(result.ok && result.status === "created").toBe(true)
    expect(txState.checkouts[0].clientId).toBe("id-1")
  })

  it("returns promo-exhausted and rolls back when redemption fails", async () => {
    const fixed = promo({ id: "promo-fix", code: "SAVE", kind: "FIXED", amountValue: 1000 })
    const { container, txState } = fakeContainer(
      { promos: { listAll: async () => [fixed] } as any },
      { redeemResult: { ok: false, reason: "exhausted" } },
    )
    const result = await createCheckoutFromCart(container, guest, { ...baseInput, promoCode: "SAVE", expectedTotalValue: 11000 }, { newId: seqIds(), now: () => now })
    expect(result).toEqual({ ok: false, error: "promo-exhausted" })
    expect(txState.committed).toBe(false)
    expect(txState.checkouts).toHaveLength(0)
    expect(txState.orders).toHaveLength(0)
  })

  it("propagates order failure and rolls back", async () => {
    const { container, txState } = fakeContainer({}, { placeOrderFail: true })
    await expect(createCheckoutFromCart(container, guest, baseInput, { newId: seqIds(), now: () => now })).rejects.toThrow("place failed")
    expect(txState.committed).toBe(false)
    expect(txState.checkouts).toHaveLength(0)
    expect(txState.orders).toHaveLength(0)
  })

  it("real placeOrder with allocatedPromo produces draft final price and discount", async () => {
    class FakeOrderRepo implements OrderRepository {
      saved: Order[] = []
      async save(order: Order) { this.saved.push(order) }
      async findById() { return null }
      async findByToken() { return null }
      async update() {}
      async listRecent() { return [] }
      async listByClient() { return [] }
      async countByClient() { return 0 }
      async findByDistributorOrderId() { return null }
      async listByStatus() { return [] }
      async search() { return { rows: [], total: 0 } }
      async sumCoinsChargedSince() { return 0 }
      async listFailedUnrefundedCoinOrders() { return [] }
      async summarizeByClient() { return { totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 } }
      async summarizeByProduct() { return { lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } } }
    }
    class FakePromoRepo implements PromoRepository {
      promos: PromoCode[] = []
      async create() {}
      async listAll() { return this.promos }
      async setActive() {}
      async redeem() { return { ok: false as const, reason: "unknown" as const } }
      async redeemForCheckout() { return { ok: false as const, reason: "unknown" as const } }
    }
    const orders = new FakeOrderRepo()
    const promos = new FakePromoRepo()
    const placeOrder = createPlaceOrder({ orders, newId: seqIds("o"), newToken: seqIds("t"), promos, now: () => now.toISOString(), wac: async () => 0 })

    const input: any = {
      client: buyer,
      product: item,
      player: player("1", "2"),
      markup: { percent: 2000 },
      coinValue: 100,
      promoCode: null,
      allocatedPromo: { promoCodeId: "promo-fix", discountValue: 333 },
      profileId: "prof1",
    }
    const placed = await placeOrder(input)
    expect(placed.promoError).toBeNull()
    expect(placed.order.discountValue).toBe(333)
    expect(placed.order.promoCodeId).toBe("promo-fix")
    // draft.finalPriceValue for this case: unit 12000, discount 333 => 11667
    expect(placed.order.price.value).toBe(11667)
  })

  it("egp confirm: starts payment once with the committed checkout (CUSTOM) and carries the result", async () => {
    const { container, txState } = fakeContainer({
      sellPrices: { listByProduct: async () => defaultConfirmedPrices("p1", 12000, 10000, "EGP") } as any,
    })
    const result = await createCheckoutFromCart(container, guest, { ...baseInput, method: "custom", expectedTotalValue: 12000 }, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    if (!result.ok || result.status !== "created") return
    expect(txState.startCalls).toHaveLength(1)
    const call = txState.startCalls[0]
    expect(call.provider).toBe("CUSTOM")
    expect(call.returnUrl).toBe(`/receipt/${result.receiptToken}`)
    expect(call.checkout.id).toBe(result.checkoutId)
    expect(call.checkout.totalValue).toBe(12000)
    expect(call.checkout.currency).toBe("EGP")
    expect(call.checkout.clientId).toBe("id-1")
    expect(call.checkout).toBe(await container.checkouts.findById(result.checkoutId))
    expect(result.payment.ok).toBe(true)
    if (result.payment.ok) {
      expect(result.payment.payment.checkoutId).toBe(result.checkoutId)
      expect(result.payment.payment.provider).toBe("CUSTOM")
      expect(result.payment.redirectUrl).toContain("/checkout/fake/")
    }
  })


  it("coins confirm: debits once via checkout coins path (not provider start) and carries paid result", async () => {
    const { container, txState } = fakeContainer({
      sellPrices: { listByProduct: async (productId: string) => productId === "p1" ? defaultConfirmedPrices("p1", 12000, 10000, "USD") : productId === "p2" ? defaultConfirmedPrices("p2", 24000, 20000, "USD") : [] } as any,
    })
    const result = await createCheckoutFromCart(container, guest, { ...baseInput, method: "coins" }, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    if (!result.ok || result.status !== "created") return
    expect(txState.startCalls).toHaveLength(0)
    expect(txState.coinsCalls).toHaveLength(1)
    expect(txState.coinsCalls[0].checkout.id).toBe(result.checkoutId)
    expect(result.payment.ok).toBe(true)
    if (result.payment.ok) {
      expect(result.payment.payment.provider).toBe("COINS")
      expect(result.payment.payment.status).toBe("PAID")
      expect(result.payment.payment.checkoutId).toBe(result.checkoutId)
      expect(result.payment.redirectUrl).toBe("")
    }
    expect(txState.committed).toBe(true)
    expect(txState.checkouts).toHaveLength(1)
    expect(txState.orders).toHaveLength(1)
    expect(await container.checkouts.findById(result.checkoutId)).not.toBeNull()
  })

  it("coins confirm insufficient funds: returns failure but keeps committed checkout resumable (no rollback)", async () => {
    const failure: StartCheckoutPaymentResult = { ok: false, error: "provider_failed" }
    const { container, txState } = fakeContainer({
      sellPrices: { listByProduct: async (productId: string) => productId === "p1" ? defaultConfirmedPrices("p1", 12000, 10000, "USD") : productId === "p2" ? defaultConfirmedPrices("p2", 24000, 20000, "USD") : [] } as any,
    }, { coinsResult: failure })
    const result = await createCheckoutFromCart(container, guest, { ...baseInput, method: "coins" }, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    if (!result.ok || result.status !== "created") return
    expect(result.payment).toEqual(failure)
    expect(txState.coinsCalls).toHaveLength(1)
    expect(txState.startCalls).toHaveLength(0)
    expect(txState.committed).toBe(true)
    expect(txState.checkouts).toHaveLength(1)
    expect(txState.orders).toHaveLength(1)
    expect(await container.checkouts.findById(result.checkoutId)).not.toBeNull()
  })

  it("payment failure: still created with committed checkout/orders and the failure, no rollback", async () => {
    const failure: StartCheckoutPaymentResult = { ok: false, error: "provider_failed" }
    const { container, txState } = fakeContainer({}, { startResult: failure })
    const result = await createCheckoutFromCart(container, guest, baseInput, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    if (!result.ok || result.status !== "created") return
    expect(result.payment).toEqual(failure)
    expect(txState.committed).toBe(true)
    expect(txState.checkouts).toHaveLength(1)
    expect(txState.orders).toHaveLength(1)
    expect(await container.checkouts.findById(result.checkoutId)).not.toBeNull()
  })

  it("unexpected payment start throw is represented as provider_failed, checkout kept", async () => {
    const { container, txState } = fakeContainer({}, { startThrows: true })
    const result = await createCheckoutFromCart(container, guest, baseInput, { newId: seqIds(), now: () => now })

    expect(result.ok && result.status === "created").toBe(true)
    if (!result.ok || result.status !== "created") return
    expect(result.payment).toEqual({ ok: false, error: "provider_failed" })
    expect(txState.committed).toBe(true)
    expect(await container.checkouts.findById(result.checkoutId)).not.toBeNull()
  })

  it("does not start payment on price_changed or validation error", async () => {
    const { container, txState } = fakeContainer()
    const changed = await createCheckoutFromCart(container, guest, { ...baseInput, expectedTotalValue: 9999 }, { newId: seqIds(), now: () => now })
    expect(changed.ok && changed.status === "price_changed").toBe(true)
    const invalid = await createCheckoutFromCart(container, guest, { ...baseInput, expectedTotalValue: 0 }, { newId: seqIds(), now: () => now })
    expect(invalid).toEqual({ ok: false, error: "price" })
    expect(txState.startCalls).toHaveLength(0)
  })
})
