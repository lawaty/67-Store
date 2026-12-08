import { describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { readTreasuryDashboard } from "./admin"
import { funding } from "@/treasury"
import { treasuryConsumption } from "@/treasury"
import { product } from "@/catalogue"
import { money } from "@/shared/money"

function fakeContainer(overrides: Partial<Container> = {}): Container {
  const now = new Date().toISOString()
  return {
    promos: { create: async () => {}, listAll: async () => [], setActive: async () => {}, redeem: async () => ({ ok: false as const, reason: "unknown" as const }),
      redeemForCheckout: async () => ({ ok: false as const, reason: "unknown" as const }) },
    settings: { get: async () => null, set: async () => {}, delete: async () => {}, all: async () => ({}) },
    wallets: { credit: async () => ({ clientId: "c1", coinBalance: 0 }), debit: async () => true, getOrCreate: async () => ({ clientId: "c1", coinBalance: 0 }), listEntries: async () => [] },
    accounts: { list: async () => ({ rows: [], total: 0 }), findById: async () => null, findByEmail: async () => null, create: async () => ({ id: "", clientId: "", email: "", username: "", passwordHash: "" }), listPreferences: async () => ({}), setPreference: async () => {} },
    clients: { findById: async () => null, save: async () => {} },
    orders: { listRecent: async () => [], search: async () => ({ rows: [], total: 0 }), save: async () => {}, findById: async () => null, findByToken: async () => null, update: async () => {}, listByClient: async () => [], findByDistributorOrderId: async () => null, listByStatus: async () => [] },
    distributor: { getBalance: async () => ({ balanceValue: 10000 }), checkPlayer: async () => ({ valid: true, name: "P" }), placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }) },
    products: { listActive: async () => [], listAll: async () => [], findByIds: async () => [], upsertMany: async (products: readonly import("@/catalogue").Product[]) => [...products], deactivateExcept: async () => 0, appendCostHistory: async () => {} },
    treasury: {
      snapshot: async () => ({ usdtValue: 10000, basisEgpValue: 0, wacEgpValue: 5000 }),
      recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: now }),
      consumeForOrder: async () => ({ id: "c", orderId: "o", usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0, createdAt: now }),
    } as any,
    syncCatalogue: async () => ({ synced: 0, deactivated: 0 }),
    checkPrice: async () => ({ ok: true } as any),
    placeOrder: async () => ({} as any),
    startPayment: async () => ({} as any),
    confirmPayment: async () => ({} as any),
    fulfilOrder: async () => ({} as any),
    syncFulfilment: async () => ({} as any),
    recordDeposit: async () => ({ ok: true } as any),
    coinSupply: { totalCoins: async () => 0 },
    fundings: {
      append: async () => {},
      totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
      listRecent: async () => [],
      findById: async () => null,
      remove: async () => false,
    },
    consumptions: {
      append: async () => {},
      totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
      findByOrder: async () => null,
      sumUsdtSince: async () => 0,
      listRecent: async () => [],
    },
    deposits: { append: async () => {}, list: async () => [], listByClient: async () => [], listRecent: async () => [], listSince: async () => [], coinWacEgpValue: async () => 0 },
    orderReport: { summarySince: async () => ({ deliveredCount: 0, revenueUsdValue: 0, marginUsdValue: 0 }), dailySeriesSince: async () => [], wacSeriesSince: async () => [], clientSummarySince: async () => [], productDailyMarginsSince: async () => [] },
    alerts: { append: async () => ({ id: "a", kind: "k", message: "m", createdAt: now }), listRecent: async () => [] },
    p2pRate: { read: async () => null },
    productReserves: { totalBalance: async () => 0 } as any,
    productReserveLedger: { snapshotAll: async () => [] } as any,
    ...overrides,
  } as unknown as Container
}

describe("readTreasuryDashboard", () => {
  it("successful balance, WAC and coverage", async () => {
    const d = await readTreasuryDashboard(fakeContainer())
    expect(d.balance).toEqual({ usdValue: 10000, egpValue: 48500 })
    expect(d.balanceError).toBe(false)
    expect(d.balanceAt).not.toBeNull()
    expect(d.p2pEgpPerUsdtValue).toBeNull()
    expect(d.recordedUsdtValue).toBe(10000)
    expect(d.recordedBasisEgpValue).toBe(0)
    expect(d.wacEgpValue).toBe(5000)
    expect(d.freeUsdtValue).toBe(0)
    expect(d.availableUsdtValue).toBe(10000)
    expect(d.reserves).toEqual([])
  })

  it("balance failure sets balanceError and balance null", async () => {
    const container = fakeContainer({
      distributor: { getBalance: async () => { throw new Error("offline") }, checkPlayer: async () => ({ valid: true, name: "P" }), placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }) },
    })
    const d = await readTreasuryDashboard(container)
    expect(d.balance).toBeNull()
    expect(d.balanceError).toBe(true)
    expect(d.balanceAt).toBeNull()
    expect(d.p2pEgpPerUsdtValue).toBeNull()
    expect(d.freeUsdtValue).toBe(0)
    expect(d.availableUsdtValue).toBe(10000)
  })

  it("computes free and available USDT from live balance, with P2P rate", async () => {
    const container = fakeContainer({
      distributor: { getBalance: async () => ({ balanceValue: 20000 }), checkPlayer: async () => ({ valid: true, name: "P" }), placeOrder: async () => ({ distributorOrderId: "d", status: "PENDING" }), getOrder: async () => ({ distributorOrderId: "d", status: "COMPLETED" }) },
      p2pRate: { read: async () => ({ egpPerUsdtValue: 51000, fetchedAt: "2026-01-01T00:00:00.000Z", source: "binance-p2p" as const, stale: false }) },
      treasury: {
        snapshot: async () => ({ usdtValue: 10000, basisEgpValue: 0, wacEgpValue: 5000 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => ({ id: "c", orderId: "o", usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0, createdAt: "now" }),
      } as any,
    })
    const d = await readTreasuryDashboard(container)
    expect(d.p2pEgpPerUsdtValue).toBe(51000)
    expect(d.p2pMaxEgpPerUsdtValue).toBeNull()
    expect(d.recordedUsdtValue).toBe(10000)
    expect(d.freeUsdtValue).toBe(10000)
    expect(d.availableUsdtValue).toBe(10000)
  })

  it("p2pMaxEgpPerUsdtValue uses the range max, never the headline or average", async () => {
    const container = fakeContainer({
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          fetchedAt: "2026-01-01T00:00:00.000Z",
          source: "binance-p2p" as const,
          stale: false,
          range: { minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10 },
        }),
      },
    })
    const d = await readTreasuryDashboard(container)
    expect(d.p2pEgpPerUsdtValue).toBe(52000)
    expect(d.p2pMaxEgpPerUsdtValue).toBe(54000)
  })

  it("p2pMaxEgpPerUsdtValue is null when range is null", async () => {
    const container = fakeContainer({
      p2pRate: {
        read: async () => ({
          egpPerUsdtValue: 52000,
          fetchedAt: "2026-01-01T00:00:00.000Z",
          source: "binance-p2p" as const,
          stale: false,
          range: null,
        }),
      },
    })
    const d = await readTreasuryDashboard(container)
    expect(d.p2pEgpPerUsdtValue).toBe(52000)
    expect(d.p2pMaxEgpPerUsdtValue).toBeNull()
  })

  it("returns no reconciliation or global reserve fields", async () => {
    const d = await readTreasuryDashboard(fakeContainer()) as any
    expect("reconciliation" in d).toBe(false)
    expect("reserve" in d).toBe(false)
  })

  it("fundings and deposits newest-first capped at 50", async () => {
    const items = Array.from({ length: 55 }, (_, i) => funding({ id: `f${i}`, egpPaidValue: 100, usdtValue: 1000, createdAt: new Date(Date.now() + i * 1000).toISOString() }))
    const container = fakeContainer({
      fundings: {
        append: async () => {},
        totals: async () => ({ usdtValue: items.reduce((sum, f) => sum + f.usdtValue, 0), basisEgpValue: items.reduce((sum, f) => sum + f.egpPaidValue, 0) }),
        listRecent: async () => items.slice(-50).reverse(),
        findById: async () => null,
        remove: async () => false,
      },
    })
    const d = await readTreasuryDashboard(container)
    expect(d.fundings).toHaveLength(50)
    expect(d.fundings[0].id).toBe("f54")
    expect(d.fundings[49].id).toBe("f5")
  })

  it("returns consumptions newest-first capped at 50", async () => {
    const items = Array.from({ length: 55 }, (_, i) =>
      treasuryConsumption({ id: `c${i}`, orderId: `o${i}`, usdtValue: (100 + i) * 10, basisEgpValue: 5000 + i, wacEgpValue: 4900 + i, createdAt: new Date(Date.now() + i * 1000).toISOString() }),
    )
    const listRecent = vi.fn(async () => items.slice(-50).reverse())
    const container = fakeContainer({
      consumptions: {
        append: async () => {},
        totals: async () => ({ usdtValue: 0, basisEgpValue: 0 }),
        findByOrder: async () => null,
        sumUsdtSince: async () => 0,
        listRecent,
      },
    })
    const d = await readTreasuryDashboard(container)
    expect(listRecent).toHaveBeenCalledWith(50)
    expect(d.consumptions).toHaveLength(50)
    expect(d.consumptions[0]).toEqual({
      id: "c54",
      orderId: "o54",
      usdtValue: 1540,
      basisEgpValue: 5054,
      wacEgpValue: 4954,
      createdAt: items[54].createdAt,
    })
    expect(d.consumptions[49].id).toBe("c5")
  })

  it("depositRates contains only EGP and USD", async () => {
    const d = await readTreasuryDashboard(fakeContainer())
    expect(d.depositRates).toHaveLength(2)
    expect(d.depositRates.map((r) => r.currency)).toEqual(["EGP", "USD"])
    expect(d.depositRates).toEqual([
      { currency: "EGP", rateValue: 50 },
      { currency: "USD", rateValue: 1 },
    ])
  })

  it("fundings exclude nothing — every recorded lot carries its basis", async () => {
    const confirmed = [
      funding({ id: "f1", egpPaidValue: 10000, usdtValue: 2000, createdAt: "2026-01-02T00:00:00.000Z" }),
    ]
    const container = fakeContainer({
      treasury: {
        snapshot: async () => ({ usdtValue: 2000, basisEgpValue: 10000, wacEgpValue: 5000 }),
        recordFunding: async () => ({ id: "f", egpPaidValue: 0, usdtValue: 0, createdAt: "now" }),
        consumeForOrder: async () => ({ id: "c", orderId: "o", usdtValue: 0, basisEgpValue: 0, wacEgpValue: 0, createdAt: "now" }),
      } as any,
      fundings: {
        append: async () => {},
        totals: async () => ({ usdtValue: confirmed.reduce((sum, f) => sum + f.usdtValue, 0), basisEgpValue: confirmed.reduce((sum, f) => sum + f.egpPaidValue, 0) }),
        listRecent: async () => confirmed,
        findById: async () => null,
        remove: async () => false,
      },
    })

    const d = await readTreasuryDashboard(container)
    expect(d.p2pEgpPerUsdtValue).toBeNull()
    expect(d.freeUsdtValue).toBe(8000)
    expect(d.availableUsdtValue).toBe(2000)
    expect(d.recordedUsdtValue).toBe(2000)
    expect(d.recordedBasisEgpValue).toBe(10000)
    expect(d.wacEgpValue).toBe(5000)
    expect(d.fundings).toEqual([
      { id: "f1", egpPaidValue: 10000, usdtValue: 2000, createdAt: "2026-01-02T00:00:00.000Z" },
    ])
  })

  it("builds per-product reserves including no-bucket defaults and totals", async () => {
    const products = [
      product({ id: "p1", distributorId: "d1", name: "86 Diamonds", cost: money(500, "USD"), game: "mlbb" }),
      product({ id: "p2", distributorId: "d2", name: "172 Diamonds", cost: money(1000, "USD"), game: "mlbb" }),
    ]
    const container = fakeContainer({
      products: { listActive: async () => products, listAll: async () => products, findByIds: async () => [], upsertMany: async () => {}, deactivateExcept: async () => 0 } as any,
      productReserveLedger: {
        snapshotAll: async () => [
          { productId: "p1", currency: "USD", ceilingValue: 1000, balanceValue: 300, headroomValue: 700, overflowTotalValue: 50 },
        ],
      } as any,
    })
    const d = await readTreasuryDashboard(container)
    expect(d.reserves).toEqual([
      { productId: "p1", productName: "86 Diamonds", currency: "USD", balanceValue: 300, ceilingValue: 1000, headroomValue: 700, overflowTotalValue: 50 },
      { productId: "p2", productName: "172 Diamonds", currency: "USD", balanceValue: 0, ceilingValue: 2000, headroomValue: 2000, overflowTotalValue: 0 },
    ])

  })
})
