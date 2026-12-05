import { describe, expect, it, vi } from "vitest"
import { createRefundOrder } from "./refund-order"
import { order } from "@/ordering"
import { money } from "../../shared/money"
import { product } from "@/catalogue"
import { player } from "@/ordering"
import { client } from "@/accounts"
import { OrderRepository } from "@/ordering"
import { WalletRepository } from "@/wallet"

function makeFailedOrder(coinsCharged: number | null = 100) {
  return order({
    id: "o1",
    token: "t1",
    profileId: "p1",
    client: client("c1"),
    product: product({ id: "mlbb:2793", game: "mlbb", distributorId: "2793", name: "55", cost: money(73, "USD") }),
    player: player("1", "2"),
    price: money(12000, "USD"),
    status: "FAILED",
    coinsCharged,
    markupPercent: 2000,
  })
}

function makeDeps() {
  const orders: OrderRepository = {
    save: vi.fn(),
    findById: vi.fn(),
    findByToken: vi.fn(),
    update: vi.fn(),
    listRecent: vi.fn().mockResolvedValue([]),
    listByClient: vi.fn().mockResolvedValue([]),
    countByClient: vi.fn().mockResolvedValue(0),
    findByDistributorOrderId: vi.fn().mockResolvedValue(null),
    listByStatus: vi.fn().mockResolvedValue([]),
    search: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
    sumCoinsChargedSince: vi.fn().mockResolvedValue(0),
    summarizeByClient: vi.fn().mockResolvedValue({ totalOrders: 0, totalPaidCoins: 0, monthlyPaidCoins: 0 }),
    listFailedUnrefundedCoinOrders: vi.fn().mockResolvedValue([]),
  } as unknown as OrderRepository
  const wallets: WalletRepository = {
    getOrCreate: vi.fn(),
    credit: vi.fn().mockResolvedValue({ clientId: "c1", coinBalance: 100 }),
    debit: vi.fn(),
    debitOnce: vi.fn(),
    creditOnce: vi.fn(),
    listEntries: vi.fn(),
    findEntryByReference: vi.fn().mockResolvedValue(null),
    reverseDebit: vi.fn().mockResolvedValue(undefined),
  } as unknown as WalletRepository
  const now = vi.fn(() => "2026-01-01T00:00:00.000Z")
  return { orders, wallets, now }
}

describe("createRefundOrder", () => {
  it("credits once and returns REFUNDED with refundedAt", async () => {
    const o = makeFailedOrder(100)
    const { orders, wallets, now } = makeDeps()
    const refund = createRefundOrder({ orders, wallets, now })
    const res = await refund(o)
    expect(wallets.credit).toHaveBeenCalledWith("c1", 100, "refund:o1", "refund:o1")
    expect(res.status).toBe("REFUNDED")
    expect(res.refundedAt).toBe("2026-01-01T00:00:00.000Z")
    expect(orders.update).toHaveBeenCalledTimes(1)
  })

  it("a second call does not credit again", async () => {
    const o = makeFailedOrder(100)
    const { orders, wallets, now } = makeDeps()
    const refund = createRefundOrder({ orders, wallets, now })
    const first = await refund(o)
    const creditCalls = (wallets.credit as any).mock.calls.length
    const second = await refund(first)
    expect((wallets.credit as any).mock.calls.length).toBe(creditCalls)
    expect(second).toBe(first)
  })

  it("coinsCharged null does nothing", async () => {
    const o = makeFailedOrder(null)
    const { orders, wallets, now } = makeDeps()
    const refund = createRefundOrder({ orders, wallets, now })
    const res = await refund(o)
    expect(wallets.credit).not.toHaveBeenCalled()
    expect(orders.update).not.toHaveBeenCalled()
    expect(res).toBe(o)
  })

  it("non-FAILED does nothing", async () => {
    const o = order({
      id: "o1",
      token: "t1",
      profileId: "p1",
      client: client("c1"),
      product: product({ id: "mlbb:2793", game: "mlbb", distributorId: "2793", name: "55", cost: money(73, "USD") }),
      player: player("1", "2"),
      price: money(12000, "USD"),
      status: "PAID",
      coinsCharged: 100,
      markupPercent: 2000,
    })
    const { orders, wallets, now } = makeDeps()
    const refund = createRefundOrder({ orders, wallets, now })
    const res = await refund(o)
    expect(wallets.credit).not.toHaveBeenCalled()
    expect(orders.update).not.toHaveBeenCalled()
    expect(res).toBe(o)
  })

  it("preserves all financial/snapshot fields through a refund", async () => {
    const trace = { v: 1 as const, inputs: { costValue: 73, resolvedPercent: 2000, markupLayer: "base" as const, markupMultiplierPercent: 10000, markupAdjustmentPercent: 0, guardPercent: 500, maxEffectivePercent: 5000 }, steps: [{ factor: "guard", source: "market_vs_wac", value: 500, unit: "percent" as const, result: 2500 }], effectivePercent: 2500, finalPriceValue: 12000, guardSurchargeValue: 300 }
    const o = order({
      id: "o1",
      token: "t1",
      profileId: "p1",
      client: client("c1"),
      clientAccount: { id: "ca1" } as any,
      termsVersion: "v1",
      termsAcceptedAt: "2026-01-01T00:00:00.000Z",
      source: "STOREFRONT",
      product: product({ id: "mlbb:2793", game: "mlbb", distributorId: "2793", name: "55", cost: money(73, "USD") }),
      player: player("1", "2"),
      price: money(12000, "USD"),
      status: "FAILED",
      coinsCharged: 100,
      markupPercent: 2000,
      discountValue: 50,
      costValue: 73,
      costUsdtValue: 7300,
      promoCodeId: "promo1",
      playerName: "P",
      wacEgpValue: 40,
      cogsEgpValue: 60,
      tradingMarginValue: 10,
      coinValue: 120,
      coinsConsumed: 100,
      pricingTrace: trace,
      guardSurchargeValue: 300,
      sellPriceLevelKey: "epic",
      reserveShareValue: 450,
      profitShareValue: 700,
      otherValue: -5,
    })
    const { orders, wallets, now } = makeDeps()
    const refund = createRefundOrder({ orders, wallets, now })
    const res = await refund(o)
    expect(res.status).toBe("REFUNDED")
    expect(res.refundedAt).toBe("2026-01-01T00:00:00.000Z")
    expect(res.profileId).toBe("p1")
    expect(res.clientAccount).toEqual({ id: "ca1" })
    expect(res.termsVersion).toBe("v1")
    expect(res.termsAcceptedAt).toBe("2026-01-01T00:00:00.000Z")
    expect(res.source).toBe("STOREFRONT")
    expect(res.costUsdtValue).toBe(7300)
    expect(res.pricingTrace).toEqual(trace)
    expect(res.guardSurchargeValue).toBe(300)
    expect(res.sellPriceLevelKey).toBe("epic")
    expect(res.reserveShareValue).toBe(450)
    expect(res.profitShareValue).toBe(700)
    expect(res.otherValue).toBe(-5)
    expect(res.discountValue).toBe(50)
    expect(res.costValue).toBe(73)
    expect(res.promoCodeId).toBe("promo1")
    expect(res.playerName).toBe("P")
    expect(res.wacEgpValue).toBe(40)
    expect(res.cogsEgpValue).toBe(60)
    expect(res.tradingMarginValue).toBe(10)
    expect(res.coinValue).toBe(120)
    expect(res.coinsConsumed).toBe(100)
    expect(orders.update).toHaveBeenCalledWith(res)
  })
})
