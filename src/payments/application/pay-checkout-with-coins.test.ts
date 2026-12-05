import { describe, expect, it } from "vitest"
import { createCheckout, type Checkout } from "@/checkout/domain/checkout"
import type { CheckoutRepository } from "@/checkout/ports/checkout-repository"
import { apply, order, player, type Order, type OrderRepository, type OrderStatus } from "@/ordering"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { money } from "@/shared/money"
import { payment, type Payment, type PaymentProviderName, type PaymentRepository, type PaymentStatus } from "@/payments"
import type { WalletRepository, Wallet, WalletEntry } from "@/wallet"
import { createPayCheckoutWithCoins } from "./pay-checkout-with-coins"

const now = new Date("2026-01-01T00:05:00.000Z")

function makeCheckout(overrides: Partial<Checkout> = {}): Checkout {
  return Object.freeze({
    ...createCheckout({
      id: "chk_1",
      token: "tok_1",
      clientId: "client_1",
      game: "mlbb",
      currency: "USD",
      totalValue: 24000,
      expiresAt: new Date("2026-01-01T01:00:00.000Z"),
      termsVersion: "2026-01",
      termsAcceptedAt: new Date("2025-12-31T23:59:59.000Z"),
      orderIds: ["ord_1", "ord_2"],
      now: new Date("2026-01-01T00:00:00.000Z"),
    }),
    ...overrides,
  })
}

function makeOrder(id: string, status: OrderStatus = "AWAITING_PAYMENT", checkoutId = "chk_1"): Order {
  let o = order({
    id,
    token: `tok-${id}`,
    profileId: "prof_1",
    client: client("client_1"),
    product: product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" }),
    player: player("u1", "s1"),
    price: money(12000, "USD"),
    markupPercent: 0,
    coinValue: 100,
    checkoutId,
  })
  if (status !== "CREATED") o = apply(o, "REQUEST_PAYMENT")
  if (status === "PAID" || status === "FULFILLING" || status === "DELIVERED") o = apply(o, "PAYMENT_CONFIRMED")
  if (status === "FULFILLING" || status === "DELIVERED") o = apply(o, "FULFILMENT_STARTED")
  if (status === "DELIVERED") o = apply(o, "DELIVERY_SUCCEEDED")
  return o
}

class InMemoryCheckouts implements CheckoutRepository {
  readonly rows = new Map<string, Checkout>()
  async findById(id: string): Promise<Checkout | null> { return this.rows.get(id) ?? null }
  async findByToken(token: string): Promise<Checkout | null> {
    for (const r of this.rows.values()) if (r.token === token) return r
    return null
  }
  async save(checkout: Checkout): Promise<void> { this.rows.set(checkout.id, checkout) }
}

class InMemoryOrders implements OrderRepository {
  readonly rows = new Map<string, Order>()
  readonly updates: Order[] = []
  async save(o: Order): Promise<void> { this.rows.set(o.id, o) }
  async findById(id: string): Promise<Order | null> { return this.rows.get(id) ?? null }
  async findByToken(): Promise<Order | null> { return null }
  async update(o: Order): Promise<void> { this.updates.push(o); this.rows.set(o.id, o) }
  async listRecent(): Promise<Order[]> { return [] }
  async listByClient(): Promise<Order[]> { return [] }
  async countByClient(): Promise<number> { return 0 }
  async findByDistributorOrderId(): Promise<Order | null> { return null }
  async listByStatus(): Promise<Order[]> { return [] }
  async listFailedUnrefundedCoinOrders(): Promise<Order[]> { return [] }
  async search(): Promise<{ rows: Order[]; total: number }> { return { rows: [], total: 0 } }
  async sumCoinsChargedSince(): Promise<number> { return 0 }
  async summarizeByClient(): Promise<{ totalOrders: number; totalPaidCoins: number; monthlyPaidCoins: number }> {
    return { totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }
  }
  async summarizeByProduct() {
    return { lifetime: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 }, thisMonth: { orders: 0, cogsValue: 0, profitValue: 0, cogsEgpValue: 0, profitEgpValue: 0 } }
  }
}

class InMemoryPayments implements PaymentRepository {
  readonly rows = new Map<string, Payment>()
  readonly saves: Payment[] = []
  key(provider: PaymentProviderName, reference: string) { return `${provider}:${reference}` }
  async save(p: Payment): Promise<void> { this.saves.push(p); this.rows.set(this.key(p.provider, p.providerReference), p) }
  async saveIfAbsent(p: Payment): Promise<boolean> {
    const k = this.key(p.provider, p.providerReference)
    if (this.rows.has(k)) return false
    await this.save(p)
    return true
  }
  async findByProviderReference(provider: PaymentProviderName, reference: string): Promise<Payment | null> {
    return this.rows.get(this.key(provider, reference)) ?? null
  }
  async findByOrderId(orderId: string): Promise<Payment[]> { return [...this.rows.values()].filter((p) => p.orderId === orderId) }
  async findByCheckoutId(checkoutId: string): Promise<Payment | null> {
    return [...this.rows.values()].find((p) => p.checkoutId === checkoutId) ?? null
  }
  async markStatus(provider: PaymentProviderName, reference: string, status: PaymentStatus): Promise<void> {
    const k = this.key(provider, reference)
    const existing = this.rows.get(k)
    if (existing) this.rows.set(k, Object.freeze({ ...existing, status }))
  }
}

class InMemoryWallets implements WalletRepository {
  readonly balances = new Map<string, number>()
  readonly entries: Array<{ clientId: string; amount: number; reason: string; reference?: string }> = []
  async getOrCreate(clientId: string): Promise<Wallet> {
    if (!this.balances.has(clientId)) this.balances.set(clientId, 0)
    return { clientId, coinBalance: this.balances.get(clientId)! }
  }
  async credit(clientId: string, amount: number, reason: string, reference?: string): Promise<Wallet> {
    const w = await this.getOrCreate(clientId)
    const next = w.coinBalance + amount
    this.balances.set(clientId, next)
    this.entries.push({ clientId, amount, reason, reference })
    return { clientId, coinBalance: next }
  }
  async debit(clientId: string, amount: number, reason: string, reference?: string): Promise<boolean> {
    const w = await this.getOrCreate(clientId)
    if (w.coinBalance < amount) return false
    this.balances.set(clientId, w.coinBalance - amount)
    this.entries.push({ clientId, amount: -amount, reason, reference })
    return true
  }
  async debitOnce(clientId: string, amount: number, reason: string): Promise<"debited" | "already" | "insufficient"> {
    const existing = this.entries.find((e) => e.clientId === clientId && e.reason === reason && e.amount === -amount)
    if (existing) return "already"
    const w = await this.getOrCreate(clientId)
    if (w.coinBalance < amount) return "insufficient"
    this.balances.set(clientId, w.coinBalance - amount)
    this.entries.push({ clientId, amount: -amount, reason })
    return "debited"
  }
  async creditOnce(clientId: string, amount: number, reason: string): Promise<"credited" | "already"> {
    const existing = this.entries.find((e) => e.clientId === clientId && e.reason === reason && e.amount === amount)
    if (existing) return "already"
    await this.credit(clientId, amount, reason)
    return "credited"
  }
  async findEntryByReference(): Promise<WalletEntry | null> { return null }
  async reverseDebit(): Promise<void> {}
  async listEntries(): Promise<WalletEntry[]> { return [] }
}

function makeHarness(balance = 100000) {
  const checkouts = new InMemoryCheckouts()
  const orders = new InMemoryOrders()
  const payments = new InMemoryPayments()
  const wallets = new InMemoryWallets()
  wallets.balances.set("client_1", balance)
  const checkout = makeCheckout()
  checkouts.rows.set(checkout.id, checkout)
  orders.rows.set("ord_1", makeOrder("ord_1"))
  orders.rows.set("ord_2", makeOrder("ord_2"))
  const pay = createPayCheckoutWithCoins({
    runInTransaction: async (fn) => fn({ checkouts, orders, payments, wallets }),
    newId: () => "pay_1",
    now: () => now,
  })
  return { checkout, checkouts, orders, payments, wallets, pay }
}

describe("createPayCheckoutWithCoins", () => {
  it("debuts once for the checkout total and settles checkout + all orders", async () => {
    const h = makeHarness(100000)
    const res = await h.pay({ checkout: h.checkout })

    expect(res.ok).toBe(true)
    if (!res.ok) throw new Error("expected ok")
    expect(res.payment.provider).toBe("COINS")
    expect(res.payment.status).toBe("PAID")
    expect(res.payment.checkoutId).toBe("chk_1")
    expect(res.payment.orderId).toBeUndefined()
    expect(res.payment.providerReference).toBe("coins:checkout:chk_1")
    expect(res.payment.amount).toEqual(money(24000, "USD"))
    expect(res.redirectUrl).toBe("")

    // one debit, checkout total
    const debits = h.wallets.entries.filter((e) => e.amount < 0)
    expect(debits).toHaveLength(1)
    expect(debits[0]).toEqual({ clientId: "client_1", amount: -24, reason: "checkout:chk_1" })
    expect((await h.wallets.getOrCreate("client_1")).coinBalance).toBe(99976)

    expect((await h.checkouts.findById("chk_1"))?.status).toBe("PAID")
    expect((await h.orders.findById("ord_1"))?.status).toBe("PAID")
    expect((await h.orders.findById("ord_2"))?.status).toBe("PAID")
  })

  it("insufficient funds fails without creating payment or changing checkout/orders", async () => {
    const h = makeHarness(10) // less than the 24 coins the checkout requires
    const res = await h.pay({ checkout: h.checkout })

    expect(res).toEqual({ ok: false, error: "provider_failed" })
    expect(h.payments.saves).toHaveLength(0)
    expect((await h.checkouts.findById("chk_1"))?.status).toBe("AWAITING_PAYMENT")
    expect((await h.orders.findById("ord_1"))?.status).toBe("AWAITING_PAYMENT")
    expect((await h.orders.findById("ord_2"))?.status).toBe("AWAITING_PAYMENT")
    expect((await h.wallets.getOrCreate("client_1")).coinBalance).toBe(10)
  })

  it("is idempotent: repeated call does not double-debit and returns paid payment", async () => {
    const h = makeHarness(100000)
    const first = await h.pay({ checkout: h.checkout })
    const second = await h.pay({ checkout: h.checkout })

    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true)
    if (second.ok) {
      expect(second.payment.status).toBe("PAID")
      expect(second.payment.provider).toBe("COINS")
      expect(second.payment.checkoutId).toBe("chk_1")
    }
    const debits = h.wallets.entries.filter((e) => e.amount < 0)
    expect(debits).toHaveLength(1)
    expect([...h.payments.rows.values()].filter((p) => p.checkoutId === "chk_1")).toHaveLength(1)
    expect((await h.wallets.getOrCreate("client_1")).coinBalance).toBe(99976)
  })
})
