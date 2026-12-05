import { describe, expect, test } from "vitest"
import { money } from "../../shared/money"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { player } from "../domain/player"
import { markup } from "../domain/pricing"
import { DEFAULT_PRODUCT_PRICING, productPricing } from "../domain/product-pricing"
import { Order } from "../domain/order"
import { OrderRepository, StaleOrder } from "../ports/order-repository"
import { createPlaceOrder } from "./place-order"
import { PromoRepository } from "@/promos"
import { PromoCode } from "@/promos"

class InMemoryOrderRepository implements OrderRepository {
  saved: Order[] = []
  async save(order: Order): Promise<void> {
    this.saved.push(order)
  }
  async findById(id: string): Promise<Order | null> {
    for (const o of this.saved) {
      if (o.id === id) return o
    }
    return null
  }
  async findByToken(token: string): Promise<Order | null> {
    for (const o of this.saved) {
      if (o.token === token) return o
    }
    return null
  }
  async update(order: Order, expectedStatus?: import("../domain/order-status").OrderStatus): Promise<void> {
    for (let i = 0; i < this.saved.length; i++) {
      if (this.saved[i].id === order.id) {
        if (expectedStatus !== undefined && this.saved[i].status !== expectedStatus) {
          throw new StaleOrder()
        }
        this.saved[i] = order
        return
      }
    }
    if (expectedStatus !== undefined) {
      throw new StaleOrder()
    }
    this.saved.push(order)
  }
  async listRecent(): Promise<Order[]> {
    return []
  }
  async listByClient(): Promise<Order[]> {
    return []
  }
  async countByClient(): Promise<number> {
    return 0
  }
  async findByDistributorOrderId(): Promise<Order | null> {
    return null
  }
  async listByStatus(): Promise<Order[]> {
    return []
  }
  async search(): Promise<{ rows: Order[]; total: number }> {
    return { rows: [], total: 0 }
  }
  async sumCoinsChargedSince(): Promise<number> {
    return 0
  }
  async listFailedUnrefundedCoinOrders(): Promise<Order[]> {
    return []
  }
  async summarizeByClient(
    clientId: string,
    monthStart: string,
  ): Promise<{ totalOrders: number; totalPaidCoins: number; monthlyPaidCoins: number }> {
    const paidStatuses = new Set(["PAID", "FULFILLING", "DELIVERED"])
    let totalOrders = 0
    let totalPaidCoins = 0
    let monthlyPaidCoins = 0
    for (const o of this.saved) {
      if (o.client.id !== clientId) continue
      totalOrders++
      if (paidStatuses.has(o.status)) {
        const coins = o.coinsCharged ?? 0
        totalPaidCoins += coins
        if (o.createdAt !== undefined && o.createdAt !== null && o.createdAt >= monthStart) {
          monthlyPaidCoins += coins
        }
      }
    }
    return { totalOrders, totalPaidCoins, monthlyPaidCoins }
  }
  async summarizeByProduct() {
    return { lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }
  }
}


class InMemoryPromoRepository implements PromoRepository {
  promos: PromoCode[] = []
  redemptions: Array<{ orderId?: string; checkoutId?: string; promoCodeId: string }> = []
  async create(input: any): Promise<void> { this.promos.push({ id: input.id, code: input.code.toUpperCase(), kind: input.kind, percent: input.percent, amountValue: input.amountValue, maxUses: input.maxUses, uses: 0, active: true, expiresAt: input.expiresAt }) }
  async listAll(): Promise<PromoCode[]> { return this.promos.map((p) => ({ ...p })) }
  async setActive(id: string, active: boolean): Promise<void> { const p = this.promos.find((x) => x.id === id); if (p) (p as any).active = active }
  async redeem(input: { code: string; orderId: string; clientId: string | null; now: string }): Promise<any> {
    const code = input.code.trim().replace(/\s+/g, " ").toUpperCase()
    const p = this.promos.find((x) => x.code === code)
    if (!p) return { ok: false, reason: "unknown" }
    if (!p.active) return { ok: false, reason: "inactive" }
    if (p.expiresAt !== null && p.expiresAt <= input.now) return { ok: false, reason: "expired" }
    if (p.maxUses !== null && p.uses >= p.maxUses) { return { ok: false, reason: "exhausted" } }
    if (this.redemptions.find((r) => r.orderId === input.orderId)) {
      const promo: PromoCode = { ...p }
      return { ok: true, promo }
    }
    (p as any).uses += 1
    this.redemptions.push({ orderId: input.orderId, promoCodeId: p.id })
    const promo: PromoCode = { ...p }
    return { ok: true, promo }
  }
  async redeemForCheckout(input: { code: string; checkoutId: string; clientId: string | null; now: string }): Promise<any> {
    const code = input.code.trim().replace(/\s+/g, " ").toUpperCase()
    const p = this.promos.find((x) => x.code === code)
    if (!p) return { ok: false, reason: "unknown" }
    if (!p.active) return { ok: false, reason: "inactive" }
    if (p.expiresAt !== null && p.expiresAt <= input.now) return { ok: false, reason: "expired" }
    if (p.maxUses !== null && p.uses >= p.maxUses) { return { ok: false, reason: "exhausted" } }
    if (this.redemptions.find((r) => r.checkoutId === input.checkoutId)) {
      const promo: PromoCode = { ...p }
      return { ok: true, promo }
    }
    (p as any).uses += 1
    this.redemptions.push({ checkoutId: input.checkoutId, promoCodeId: p.id })
    const promo: PromoCode = { ...p }
    return { ok: true, promo }
  }
}

describe("place-order", () => {
  test("saves exactly one order and returns it", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o1", newToken: () => "tok1", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const result = (await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })).order
    expect(repo.saved.length).toBe(1)
    expect(result).toBe(repo.saved[0])
  })

  test("the saved order has status CREATED, the injected id and token, and the quoted price", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o2", newToken: () => "tok2", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const result = (await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })).order
    expect(result.id).toBe("o2")
    expect(result.token).toBe("tok2")
    expect(result.status).toBe("CREATED")
    expect(result.price.value).toBe(12000)
    expect(result.price.currency).toBe("USD")
    expect(result.costUsdtValue).toBeNull()
  })



  test("client, product and player are carried through by reference", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o5", newToken: () => "tok5", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const result = (await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })).order
    expect(result.client).toBe(c)
    expect(result.product).toBe(p)
    expect(result.player).toBe(pl)
  })

  test("newId and newToken are each called once per call", async () => {
    const repo = new InMemoryOrderRepository()
    let idCalls = 0
    let tokenCalls = 0
    const placeOrder = createPlaceOrder({
      orders: repo,
      newId: () => {
        idCalls++
        return "o6"
      },
      newToken: () => {
        tokenCalls++
        return "tok6"
      },
      promos: new InMemoryPromoRepository(),
      now: () => "2026-01-01T00:00:00.000Z",
      wac: async () => 0,
    })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })
    expect(idCalls).toBe(1)
    expect(tokenCalls).toBe(1)
  })

  test("the order is persisted before it is returned (assert the fake recorded the same object that was returned)", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o7", newToken: () => "tok7", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const result = (await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })).order
    expect(repo.saved[0]).toBe(result)
  })

  test("a failing save rejects and the order is not returned", async () => {
    const repo = new InMemoryOrderRepository()
    repo.save = async () => {
      throw new Error("fail")
    }
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o8", newToken: () => "tok8", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    await expect(placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })).rejects.toThrow("fail")
    expect(repo.saved.length).toBe(0)
  })

  test("source: \"MANUAL\" reaches the saved order", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o9", newToken: () => "tok9", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const result = (await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, source: "MANUAL", profileId: "prof1" })).order
    expect(repo.saved.length).toBe(1)
    expect(result.source).toBe("MANUAL")
    expect(repo.saved[0].source).toBe("MANUAL")
  })
})

describe("place-order promo codes", () => {
  function makeRepo() {
    return new InMemoryPromoRepository()
  }

  test("percent discount applied after markup", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    await promos.create({ id: "promo1", code: "P10", kind: "PERCENT", percent: 1000, amountValue: null, maxUses: null, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "P10", profileId: "prof1" })
    expect(res.promoError).toBeNull()
    expect(res.order.price.value).toBe(10800)
    expect(res.order.discountValue).toBe(1200)
    expect(res.order.promoCodeId).toBe("promo1")
    expect(res.order.costValue).toBe(10000)
  })

  test("fixed discount", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    await promos.create({ id: "promo2", code: "F5", kind: "FIXED", percent: null, amountValue: 500, maxUses: null, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "F5", profileId: "prof1" })
    expect(res.promoError).toBeNull()
    expect(res.order.price.value).toBe(11500)
    expect(res.order.discountValue).toBe(500)
  })

  test("clamp at distributor cost", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    await promos.create({ id: "promo3", code: "BIG", kind: "PERCENT", percent: 9000, amountValue: null, maxUses: null, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "BIG", profileId: "prof1" })
    expect(res.promoError).toBeNull()
    expect(res.order.price.value).toBe(10000)
    expect(res.order.discountValue).toBe(2000)
  })

  test("code consumed on creation", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    await promos.create({ id: "promo4", code: "USE", kind: "FIXED", percent: null, amountValue: 100, maxUses: 5, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "USE", profileId: "prof1" })
    expect(promos.promos[0].uses).toBe(1)
  })

  test("invalid code returns unknown", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "NOPE", profileId: "prof1" })
    expect(res.promoError).toBe("unknown")
    expect(res.order.price.value).toBe(12000)
  })

  test("expired code returns expired", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    await promos.create({ id: "promo5", code: "EXP", kind: "FIXED", percent: null, amountValue: 100, maxUses: null, expiresAt: "2025-01-01T00:00:00.000Z" })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "EXP", profileId: "prof1" })
    expect(res.promoError).toBe("expired")
  })

  test("exhausted code returns exhausted", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    await promos.create({ id: "promo6", code: "EXH", kind: "FIXED", percent: null, amountValue: 100, maxUses: 0, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "EXH", profileId: "prof1" })
    expect(res.promoError).toBe("exhausted")
  })

  test("null code leaves price untouched", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })
    expect(res.promoError).toBeNull()
    expect(res.order.price.value).toBe(12000)
  })

  test("allocated promo skips redeem, sets order discount/promoCodeId, and saves expected order", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    let redeemCalls = 0
    promos.redeem = async () => {
      redeemCalls++
      return { ok: false, reason: "unknown" }
    }
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o-alloc", newToken: () => "tok-alloc", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({
      client: c,
      product: p,
      player: pl,
      markup: markup(2000),
      coinValue: 100,
      promoCode: null,
      allocatedPromo: { promoCodeId: "promo-alloc", discountValue: 500 },
      profileId: "prof1",
    })
    expect(redeemCalls).toBe(0)
    expect(res.promoError).toBeNull()
    expect(res.order.id).toBe("o-alloc")
    expect(res.order.price.value).toBe(11500)
    expect(res.order.discountValue).toBe(500)
    expect(res.order.promoCodeId).toBe("promo-alloc")
    expect(repo.saved).toHaveLength(1)
    expect(repo.saved[0]).toBe(res.order)
  })

  test("allocated promo with 0 discount is applied", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    let redeemCalls = 0
    promos.redeem = async () => {
      redeemCalls++
      return { ok: false, reason: "unknown" }
    }
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o-zero", newToken: () => "tok-zero", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({
      client: c,
      product: p,
      player: pl,
      markup: markup(2000),
      coinValue: 100,
      promoCode: null,
      allocatedPromo: { promoCodeId: "promo-zero", discountValue: 0 },
      profileId: "prof1",
    })
    expect(redeemCalls).toBe(0)
    expect(res.promoError).toBeNull()
    expect(res.order.price.value).toBe(12000)
    expect(res.order.discountValue).toBe(0)
    expect(res.order.promoCodeId).toBe("promo-zero")
  })

  test("both promoCode and allocatedPromo throws", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = makeRepo()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    await expect(
      placeOrder({
        client: c,
        product: p,
        player: pl,
        markup: markup(2000),
        coinValue: 100,
        promoCode: "CODE",
        allocatedPromo: { promoCodeId: "promo-alloc", discountValue: 100 },
        profileId: "prof1",
      }),
    ).rejects.toThrow()
    expect(repo.saved).toHaveLength(0)
  })

  test("input carrying consent values produces a saved order carrying the same values", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({
      client: c,
      product: p,
      player: pl,
      markup: markup(2000),
      coinValue: 100,
      promoCode: null,
      profileId: "prof1",
      termsVersion: "v1",
      termsAcceptedAt: "2026-01-02T03:04:05.000Z",
    })
    expect(res.order.termsVersion).toBe("v1")
    expect(res.order.termsAcceptedAt).toBe("2026-01-02T03:04:05.000Z")
    expect(repo.saved[0].termsVersion).toBe("v1")
    expect(repo.saved[0].termsAcceptedAt).toBe("2026-01-02T03:04:05.000Z")
  })
})

describe("place-order snapshot", () => {
  test("snapshots WAC, COGS and trading margin", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 5000 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(100, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const result = (await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })).order
    expect(result.wacEgpValue).toBe(5000)
    expect(result.cogsEgpValue).toBe(Math.floor((100 * 5000 + 50) / 100))
    expect(result.tradingMarginValue).toBe(result.price.value - 100)
  })

  test("a promo-discounted order stores the discounted margin and it is >= 0", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = new InMemoryPromoRepository()
    await promos.create({ id: "promo1", code: "BIG", kind: "PERCENT", percent: 9000, amountValue: null, maxUses: null, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "BIG", profileId: "prof1" })
    expect(res.order.tradingMarginValue).toBeGreaterThanOrEqual(0)
    expect(res.order.tradingMarginValue).toBe(res.order.price.value - 10000)
  })
})

describe("place-order confirmed sell price", () => {
  const confirmed = { levelKey: "epic", priceValue: 13000, reserveValue: 1000, profitValue: 2000, currency: "USD" }

  test("charges the confirmed price verbatim, not the legacy quote", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o1", newToken: () => "tok1", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 0, maxEffectivePercent: 10000 }, confirmedSellPrice: confirmed, profileId: "prof1" })
    expect(res.order.price.value).toBe(13000)
    expect(res.order.price.currency).toBe("USD")
  })

  test("snapshots the level key and the reserve/profit/other partitions", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o1", newToken: () => "tok1", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, confirmedSellPrice: confirmed, profileId: "prof1" })
    expect(res.order.sellPriceLevelKey).toBe("epic")
    expect(res.order.reserveShareValue).toBe(1000)
    expect(res.order.profitShareValue).toBe(2000)
    expect(res.order.otherValue).toBe(13000 - 10000 - 1000 - 2000)
  })

  test("otherValue goes negative when the product cost drifted above the confirmed price partition", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o1", newToken: () => "tok1", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(12500, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, confirmedSellPrice: confirmed, profileId: "prof1" })
    expect(res.order.otherValue).toBe(13000 - 12500 - 1000 - 2000)
    expect(res.order.otherValue).toBeLessThan(0)
  })

  test("keeps guardSurchargeValue and markupPercent as the recommendation snapshot, not the charge", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o1", newToken: () => "tok1", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 500, maxEffectivePercent: 10000 }, confirmedSellPrice: confirmed, profileId: "prof1" })
    expect(res.order.price.value).toBe(13000)
    expect(res.order.guardSurchargeValue).toBeGreaterThan(0)
    expect(res.order.markupPercent).toBe(2000)
    expect(res.order.pricingTrace).not.toBeNull()
  })

  test("legacy orders (no confirmedSellPrice) carry null snapshot fields and the legacy price", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o1", newToken: () => "tok1", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })
    expect(res.order.price.value).toBe(12000)
    expect(res.order.sellPriceLevelKey).toBeNull()
    expect(res.order.reserveShareValue).toBeNull()
    expect(res.order.profitShareValue).toBeNull()
    expect(res.order.otherValue).toBeNull()
  })
})

describe("place-order pricing", () => {
  test("omitted pricing: null trace and null guard surcharge, price identical", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, profileId: "prof1" })
    expect(res.order.pricingTrace).toBeNull()
    expect(res.order.guardSurchargeValue).toBeNull()
    expect(res.order.price.value).toBe(12000)
  })

  test("default formula: charged price equals legacy quote", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 0, maxEffectivePercent: 10000 }, profileId: "prof1" })
    expect(res.order.price.value).toBe(12000)
    expect(res.order.pricingTrace).not.toBeNull()
    expect(res.order.pricingTrace!.finalPriceValue).toBe(12000)
    expect(res.order.guardSurchargeValue).toBe(0)
  })

  test("positive guardPercent: price strictly higher and surcharge equals difference", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const unguarded = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 0, maxEffectivePercent: 10000 }, profileId: "prof1" })
    const guarded = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 500, maxEffectivePercent: 10000 }, profileId: "prof1" })
    expect(guarded.order.price.value).toBeGreaterThan(unguarded.order.price.value)
    expect(guarded.order.guardSurchargeValue).toBe(guarded.order.price.value - unguarded.order.price.value)
  })

  test("tuned formula: price higher than default", async () => {
    const repo = new InMemoryOrderRepository()
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos: new InMemoryPromoRepository(), now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const def = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 0, maxEffectivePercent: 10000 }, profileId: "prof1" })
    const tuned = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: null, pricing: { layer: "base", formula: productPricing({ markupMultiplierPercent: 12000 }), guardPercent: 0, maxEffectivePercent: 10000 }, profileId: "prof1" })
    expect(tuned.order.price.value).toBeGreaterThan(def.order.price.value)
    expect(tuned.order.pricingTrace).not.toBeNull()
  })



  test("pricing present with promo: discount applies after traced price", async () => {
    const repo = new InMemoryOrderRepository()
    const promos = new InMemoryPromoRepository()
    await promos.create({ id: "promo1", code: "P10", kind: "PERCENT", percent: 1000, amountValue: null, maxUses: null, expiresAt: null })
    const placeOrder = createPlaceOrder({ orders: repo, newId: () => "o", newToken: () => "t", promos, now: () => "2026-01-01T00:00:00.000Z", wac: async () => 0 })
    const c = client("c1")
    const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
    const pl = player("u1", "s1")
    const res = await placeOrder({ client: c, product: p, player: pl, markup: markup(2000), coinValue: 100, promoCode: "P10", pricing: { layer: "base", formula: DEFAULT_PRODUCT_PRICING, guardPercent: 0, maxEffectivePercent: 10000 }, profileId: "prof1" })
    expect(res.order.pricingTrace!.finalPriceValue).toBe(12000)
    expect(res.order.price.value).toBe(10800)
  })
})