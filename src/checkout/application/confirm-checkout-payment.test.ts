import { describe, expect, it } from "vitest"
import { apply, order, player, type Order, type OrderRepository, type OrderStatus } from "@/ordering"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { payment, type Payment, type PaymentRepository, type PaymentProviderName, type PaymentStatus } from "@/payments"
import { money } from "@/shared/money"
import { createCheckout, type Checkout, type CheckoutStatus } from "../domain/checkout"
import type { CheckoutRepository } from "../ports/checkout-repository"
import { createConfirmCheckoutPayment } from "./confirm-checkout-payment"

const now = new Date("2026-01-01T00:05:00.000Z")

function makeCheckout(orderIds: string[], overrides: Partial<Checkout> = {}): Checkout {
  return Object.freeze({
    ...createCheckout({
      id: "chk_1",
      token: "tok_1",
      clientId: "client_1",
      game: "mlbb",
      currency: "USD",
      totalValue: 2000,
      expiresAt: new Date("2026-01-01T01:00:00.000Z"),
      termsVersion: "2026-01",
      termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
      orderIds,
      now: new Date("2026-01-01T00:00:00.000Z"),
    }),
    ...overrides,
  })
}

function makeOrder(id: string, status: OrderStatus = "AWAITING_PAYMENT"): Order {
  let o = order({
    id,
    token: `tok-${id}`,
    profileId: "prof_1",
    client: client("client_1"),
    product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" }),
    player: player("u1", "s1"),
    price: money(10000, "USD"),
    markupPercent: 0,
    checkoutId: "chk_1",
  })
  if (status !== "CREATED") {
    o = apply(o, "REQUEST_PAYMENT")
  }
  if (status === "PAID" || status === "FULFILLING" || status === "DELIVERED") {
    o = apply(o, "PAYMENT_CONFIRMED")
  }
  if (status === "FULFILLING" || status === "DELIVERED") {
    o = apply(o, "FULFILMENT_STARTED")
  }
  if (status === "DELIVERED") {
    o = apply(o, "DELIVERY_SUCCEEDED")
  }
  return o
}

class InMemoryCheckouts implements CheckoutRepository {
  readonly rows = new Map<string, Checkout>()
  readonly saves: Checkout[] = []

  async findById(id: string): Promise<Checkout | null> {
    return this.rows.get(id) ?? null
  }

  async findByToken(token: string): Promise<Checkout | null> {
    for (const row of this.rows.values()) {
      if (row.token === token) return row
    }
    return null
  }

  async save(checkout: Checkout): Promise<void> {
    this.saves.push(checkout)
    this.rows.set(checkout.id, checkout)
  }
}

class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>()
  readonly updates: Order[] = []

  async save(o: Order): Promise<void> {
    this.rows.set(o.id, o)
  }

  async findById(id: string): Promise<Order | null> {
    return this.rows.get(id) ?? null
  }

  async update(o: Order): Promise<void> {
    this.updates.push(o)
    this.rows.set(o.id, o)
  }

  async findByToken(): Promise<Order | null> {
    return null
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
  async listFailedUnrefundedCoinOrders(): Promise<Order[]> {
    return []
  }
  async search(): Promise<{ rows: Order[]; total: number }> {
    return { rows: [], total: 0 }
  }
  async sumCoinsChargedSince(): Promise<number> {
    return 0
  }
  async summarizeByClient(): Promise<{ totalOrders: number; totalPaidCoins: number; monthlyPaidCoins: number }> {
    return { totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }
  }
  async summarizeByProduct() {
    return {
      lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 },
      thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 },
    }
  }
}

class InMemoryPayments implements PaymentRepository {
  readonly rows = new Map<string, Payment>()
  readonly statusCalls: Array<{ provider: PaymentProviderName; reference: string; status: PaymentStatus }> = []

  private key(provider: PaymentProviderName, reference: string): string {
    return `${provider}:${reference}`
  }

  async save(p: Payment): Promise<void> {
    this.rows.set(this.key(p.provider, p.providerReference), p)
  }
  async saveIfAbsent(p: Payment): Promise<boolean> {
    if (this.rows.has(this.key(p.provider, p.providerReference))) return false
    await this.save(p)
    return true
  }
  async findByProviderReference(provider: PaymentProviderName, reference: string): Promise<Payment | null> {
    return this.rows.get(this.key(provider, reference)) ?? null
  }
  async findByOrderId(): Promise<Payment[]> {
    return []
  }
  async findByCheckoutId(checkoutId: string): Promise<Payment | null> {
    for (const row of this.rows.values()) {
      if (row.checkoutId === checkoutId) return row
    }
    return null
  }
  async markStatus(provider: PaymentProviderName, reference: string, status: PaymentStatus): Promise<void> {
    this.statusCalls.push({ provider, reference, status })
    const key = this.key(provider, reference)
    const row = this.rows.get(key)
    if (row !== undefined) {
      this.rows.set(key, Object.freeze({ ...row, status }))
    }
  }
}

function makeHarness(options: {
  checkoutStatus?: CheckoutStatus
  orderStatuses?: OrderStatus[]
  extraOrders?: Order[]
  paymentStatus?: PaymentStatus
} = {}) {
  const checkoutOrderIds = (options.orderStatuses ?? ["AWAITING_PAYMENT", "AWAITING_PAYMENT"]).map(
    (_, index) => `ord_${index + 1}`,
  )
  const checkout = makeCheckout(checkoutOrderIds, { status: options.checkoutStatus ?? "AWAITING_PAYMENT" })
  const checkouts = new InMemoryCheckouts()
  const orders = new InMemoryOrders()
  const payments = new InMemoryPayments()
  checkouts.rows.set(checkout.id, checkout)
  ;(options.orderStatuses ?? ["AWAITING_PAYMENT", "AWAITING_PAYMENT"]).forEach((status, index) => {
    const o = makeOrder(`ord_${index + 1}`, status)
    orders.rows.set(o.id, o)
  })
  for (const extra of options.extraOrders ?? []) {
    orders.rows.set(extra.id, extra)
  }
  const p = payment({
    id: "pay_1",
    checkoutId: checkout.id,
    provider: "CUSTOM",
    providerReference: "ref_1",
    amount: money(checkout.totalValue, "USD"),
    status: options.paymentStatus ?? "PENDING",
  })
  payments.rows.set("CUSTOM:ref_1", p)

  let transactions = 0
  const settle = createConfirmCheckoutPayment({
    runInTransaction: async (fn) => {
      transactions += 1
      return fn({ checkouts, orders, payments })
    },
    now: () => now,
  })

  return { checkout, checkouts, orders, payments, payment: p, settle, transactionCount: () => transactions }
}

describe("createConfirmCheckoutPayment", () => {
  it("marks the checkout payment, the checkout and all of its orders paid in one transaction", async () => {
    const h = makeHarness()

    const result = await h.settle({ payment: h.payment, checkout: h.checkout })

    expect(h.transactionCount()).toBe(1)
    expect(result.changed).toBe(true)
    expect(result.checkout.status).toBe("PAID")
    expect(result.orders.map((o) => o.status)).toEqual(["PAID", "PAID"])
    expect((await h.checkouts.findById(h.checkout.id))?.status).toBe("PAID")
    expect(h.orders.rows.get("ord_1")?.status).toBe("PAID")
    expect(h.orders.rows.get("ord_2")?.status).toBe("PAID")
    expect(h.payments.statusCalls).toEqual([
      { provider: "CUSTOM", reference: "ref_1", status: "PAID" },
    ])
    expect((await h.payments.findByProviderReference("CUSTOM", "ref_1"))?.status).toBe("PAID")
    expect(h.checkouts.saves).toHaveLength(1)
    expect(h.orders.updates).toHaveLength(2)
  })

  it("does not attach the checkout payment reference to the orders", async () => {
    const h = makeHarness()

    const result = await h.settle({ payment: h.payment, checkout: h.checkout })

    expect(result.orders.every((o) => o.paymentReference === null)).toBe(true)
  })

  it("is a no-op when the payment, checkout and orders are already paid", async () => {
    const h = makeHarness({
      checkoutStatus: "PAID",
      orderStatuses: ["PAID", "PAID"],
      paymentStatus: "PAID",
    })

    const result = await h.settle({ payment: h.payment, checkout: h.checkout })

    expect(result.changed).toBe(false)
    expect(h.payments.statusCalls).toHaveLength(0)
    expect(h.checkouts.saves).toHaveLength(0)
    expect(h.orders.updates).toHaveLength(0)
    expect(h.transactionCount()).toBe(1)
  })

  it("does not apply twice when the same settlement is repeated", async () => {
    const h = makeHarness()

    await h.settle({ payment: h.payment, checkout: h.checkout })
    const saved = await h.payments.findByProviderReference("CUSTOM", "ref_1")
    const settledCheckout = await h.checkouts.findById(h.checkout.id)
    const again = await h.settle({ payment: saved!, checkout: settledCheckout! })

    expect(again.changed).toBe(false)
    expect(h.payments.statusCalls).toHaveLength(1)
    expect(h.checkouts.saves).toHaveLength(1)
    expect(h.orders.updates).toHaveLength(2)
  })

  it("leaves an order belonging to another checkout untouched", async () => {
    const other = makeOrder("ord_other", "AWAITING_PAYMENT")
    const h = makeHarness({ extraOrders: [other] })

    await h.settle({ payment: h.payment, checkout: h.checkout })

    expect(h.orders.rows.get("ord_other")?.status).toBe("AWAITING_PAYMENT")
    expect(h.orders.updates.some((o) => o.id === "ord_other")).toBe(false)
  })

  it("settles a late capture of an already-FAILED checkout payment", async () => {
    const h = makeHarness({ paymentStatus: "FAILED" })

    const result = await h.settle({ payment: h.payment, checkout: h.checkout })

    expect(result.changed).toBe(true)
    expect(result.checkout.status).toBe("PAID")
    expect((await h.payments.findByProviderReference("CUSTOM", "ref_1"))?.status).toBe("PAID")
  })
})
