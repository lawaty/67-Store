import { describe, expect, it } from "vitest"
import { createPayWithCoins } from "./pay-with-coins"
import { Payment, PaymentProviderName, PaymentStatus } from "../domain/payment"
import { PaymentRepository } from "../ports/payment-repository"
import { OrderRepository, StaleOrder } from "@/ordering"
import { Order, apply, attachPayment, order } from "@/ordering"
import { Client } from "@/accounts"
import { Product } from "@/catalogue"
import { Player } from "@/ordering"
import { money } from "@/shared/money"
import { WalletRepository, Wallet, WalletEntry } from "@/wallet"

function makeClient(): Client {
  return { id: "c1" }
}

function makeProduct(): Product {
  return { id: "p1", distributorId: "D1", name: "Coins", cost: money(10000, "USD"), game: "game" }
}

function makePlayer(): Player {
  return { userId: "u1", serverId: "s1" }
}

class InMemoryPayments implements PaymentRepository {
  payments = new Map<string, Payment>()

  key(provider: PaymentProviderName, reference: string) {
    return `${provider}:${reference}`
  }

  async save(p: Payment): Promise<void> {
    this.payments.set(this.key(p.provider, p.providerReference), p)
  }

  async saveIfAbsent(p: Payment): Promise<boolean> {
    if (p.orderId === undefined) {
      this.payments.set(this.key(p.provider, p.providerReference), p)
      return true
    }
    const existing = await this.findByOrderId(p.orderId)
    const same = existing.find((x) => x.provider === p.provider && x.providerReference === p.providerReference)
    if (same) return false
    this.payments.set(this.key(p.provider, p.providerReference), p)
    return true
  }

  async findByProviderReference(provider: PaymentProviderName, reference: string): Promise<Payment | null> {
    return this.payments.get(this.key(provider, reference)) ?? null
  }

  async findByOrderId(orderId: string): Promise<Payment[]> {
    return [...this.payments.values()].filter((p) => p.orderId === orderId)
  }

  async findByCheckoutId(checkoutId: string): Promise<Payment | null> {
    return [...this.payments.values()].find((p) => p.checkoutId === checkoutId) ?? null
  }

  async markStatus(provider: PaymentProviderName, reference: string, status: PaymentStatus): Promise<void> {
    const k = this.key(provider, reference)
    const existing = this.payments.get(k)
    if (existing) {
      this.payments.set(k, Object.freeze({ ...existing, status }))
    }
  }
}

class InMemoryOrders implements OrderRepository {
  orders = new Map<string, Order>()
  staleOnce = false

  async save(o: Order): Promise<void> {
    this.orders.set(o.id, o)
  }

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) ?? null
  }

  async findByToken(token: string): Promise<Order | null> {
    for (const o of this.orders.values()) if (o.token === token) return o
    return null
  }

  async update(o: Order, expectedStatus?: import("@/ordering").OrderStatus): Promise<void> {
    if (this.staleOnce) {
      this.staleOnce = false
      throw new StaleOrder()
    }
    const existing = this.orders.get(o.id)
    if (expectedStatus !== undefined) {
      if (!existing || existing.status !== expectedStatus) throw new StaleOrder()
    }
    this.orders.set(o.id, o)
  }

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

class InMemoryWallets implements WalletRepository {
  balances = new Map<string, number>()
  entries: Array<{ clientId: string; amount: number; reason: string; reference?: string }> = []
  forceDebitOnce?: "debited" | "already" | "insufficient"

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
    if (this.forceDebitOnce) return this.forceDebitOnce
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
  async findEntryByReference(reference: string): Promise<WalletEntry | null> {
    const e = this.entries.find((x) => x.reference === reference)
    if (!e) return null
    return { id: reference, amount: e.amount, reason: e.reason, reference, createdAt: "2026-01-01T00:00:00.000Z" }
  }
  async reverseDebit(reference: string): Promise<void> {
    const e = this.entries.find((x) => x.reference === reference)
    if (!e || e.amount >= 0) throw new Error("not used in this test")
    this.balances.set(e.clientId, (this.balances.get(e.clientId) ?? 0) + Math.abs(e.amount))
  }
  async listEntries(): Promise<WalletEntry[]> { return [] }
}

async function makeAwaitingOrder(overrides: Partial<Order> = {}): Promise<Order> {
  let o = order({
    id: "ord1",
    token: "t1",
    profileId: "prof1",
    client: makeClient(),
    product: makeProduct(),
    player: makePlayer(),
    price: money(12000, "USD"),
    coinValue: 100,
    markupPercent: 2000,
    ...overrides,
  })
  o = apply(o, "REQUEST_PAYMENT")
  o = Object.freeze({ ...o, coinsConsumed: 12000 })
  return o
}

describe("createPayWithCoins", () => {
  it("happy: one wallet debit entry, one COINS/PAID payment, order PAID, coinsCharged and coinsConsumed set", async () => {
    const payments = new InMemoryPayments()
    const orders = new InMemoryOrders()
    const wallets = new InMemoryWallets()
    await wallets.credit("c1", 50000, "seed")
    const awaiting = await makeAwaitingOrder()
    await orders.save(awaiting)

    const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: () => "pay1" })
    const res = await payWithCoins({ orderId: "ord1" })

    expect(res.ok).toBe(true)
    if (!res.ok) throw new Error("expected ok")
    expect(res.order.status).toBe("PAID")
    expect(res.order.coinsCharged).toBe(12000)
    expect(res.order.coinsConsumed).toBe(12000)
    const debitEntries = wallets.entries.filter((e) => e.amount < 0)
    expect(debitEntries).toHaveLength(1)
    expect(debitEntries[0]).toEqual({ clientId: "c1", amount: -12000, reason: "order:ord1" })
    const p = await payments.findByProviderReference("COINS", "coins:ord1")
    expect(p).not.toBeNull()
    expect(p?.status).toBe("PAID")
    expect(p?.provider).toBe("COINS")
    expect(p?.orderId).toBe("ord1")
  })

  it("insufficient: error coins, no payment row, order stays AWAITING_PAYMENT, balance unchanged", async () => {
    const payments = new InMemoryPayments()
    const orders = new InMemoryOrders()
    const wallets = new InMemoryWallets()
    await wallets.credit("c1", 100, "seed")
    const awaiting = await makeAwaitingOrder()
    await orders.save(awaiting)
    const balanceBefore = (await wallets.getOrCreate("c1")).coinBalance

    const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: () => "pay1" })
    const res = await payWithCoins({ orderId: "ord1" })

    expect(res).toEqual({ ok: false, error: "coins" })
    expect(await payments.findByProviderReference("COINS", "coins:ord1")).toBeNull()
    expect((await orders.findById("ord1"))?.status).toBe("AWAITING_PAYMENT")
    expect((await wallets.getOrCreate("c1")).coinBalance).toBe(balanceBefore)
  })

  it("double confirm: exactly one debit entry and one payment row; second returns ok with paid order", async () => {
    const payments = new InMemoryPayments()
    const orders = new InMemoryOrders()
    const wallets = new InMemoryWallets()
    await wallets.credit("c1", 50000, "seed")
    const awaiting = await makeAwaitingOrder()
    await orders.save(awaiting)

    const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: () => "pay1" })
    const first = await payWithCoins({ orderId: "ord1" })
    const second = await payWithCoins({ orderId: "ord1" })

    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true)
    if (second.ok) expect(second.order.status).toBe("PAID")
    const debitEntries = wallets.entries.filter((e) => e.amount < 0)
    expect(debitEntries).toHaveLength(1)
    expect(await payments.findByProviderReference("COINS", "coins:ord1")).not.toBeNull()
    // only one payment stored total
    expect([...payments.payments.values()].filter((p) => p.orderId === "ord1")).toHaveLength(1)
  })

  it("paid-but-unconfirmed crash recovery: debit already exists then completes without second debit", async () => {
    const payments = new InMemoryPayments()
    const orders = new InMemoryOrders()
    const wallets = new InMemoryWallets()
    await wallets.credit("c1", 50000, "seed")
    const awaiting = await makeAwaitingOrder()
    await orders.save(awaiting)
    // simulate debit already happened
    await wallets.debitOnce("c1", 12000, "order:ord1")

    const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: () => "pay1" })
    const res = await payWithCoins({ orderId: "ord1" })

    expect(res.ok).toBe(true)
    if (res.ok) expect(res.order.status).toBe("PAID")
    const debitEntries = wallets.entries.filter((e) => e.amount < 0)
    expect(debitEntries).toHaveLength(1)
    expect(await payments.findByProviderReference("COINS", "coins:ord1")).not.toBeNull()
  })

  it("wrong status (e.g. CREATED) returns status error", async () => {
    const payments = new InMemoryPayments()
    const orders = new InMemoryOrders()
    const wallets = new InMemoryWallets()
    const o = order({
      id: "ord1",
      token: "t1",
      profileId: "prof1",
      client: makeClient(),
      product: makeProduct(),
      player: makePlayer(),
      price: money(12000, "USD"),
      coinValue: 100,
      markupPercent: 2000,
    })
    await orders.save(Object.freeze({ ...o, coinsConsumed: 12000 }))

    const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: () => "pay1" })
    const res = await payWithCoins({ orderId: "ord1" })

    expect(res).toEqual({ ok: false, error: "status" })
  })

  it("stale write returns conflict", async () => {
    const payments = new InMemoryPayments()
    const orders = new InMemoryOrders()
    const wallets = new InMemoryWallets()
    await wallets.credit("c1", 50000, "seed")
    const awaiting = await makeAwaitingOrder()
    await orders.save(awaiting)
    orders.staleOnce = true
    // make re-load see still awaiting (not paid with coins) to get conflict
    const payWithCoins = createPayWithCoins({ orders, wallets, payments, newId: () => "pay1" })
    const res = await payWithCoins({ orderId: "ord1" })

    expect(res).toEqual({ ok: false, error: "conflict" })
  })
})
