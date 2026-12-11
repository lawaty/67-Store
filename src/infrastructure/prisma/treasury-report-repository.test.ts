import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaTreasuryReportRepository } from "./treasury-report-repository"

function fakeDb(queryResults: Array<any>[]) {
  const q = vi.fn()
  for (let i = 0; i < queryResults.length; i++) {
    q.mockResolvedValueOnce(queryResults[i])
  }
  return {
    $queryRawUnsafe: q,
  } as unknown as PrismaClient
}

describe("createPrismaTreasuryReportRepository.wacSeriesSince", () => {
  it("a consumption-only day does not move the funding-derived WAC", async () => {
    const db = fakeDb([
      // funding
      [
        { day: "2026-01-01", usdtValue: 10000, basisEgpValue: 30000 },
      ],
      // consumption
      [
        { day: "2026-01-02", usdtValue: 5000, basisEgpValue: 16000 },
      ],
    ])
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.wacSeriesSince("2026-01-01")
    expect(res).toEqual([
      { day: "2026-01-01", wacEgpValue: 3000 },
      { day: "2026-01-02", wacEgpValue: 3000 },
    ])
  })

  it("a consumption that drains the funding balance makes the WAC zero", async () => {
    const db = fakeDb([
      [ { day: "2026-01-01", usdtValue: 10000, basisEgpValue: 30000 } ],
      [ { day: "2026-01-02", usdtValue: 10000, basisEgpValue: 30000 } ],
    ])
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.wacSeriesSince("2026-01-01")
    expect(res).toEqual([
      { day: "2026-01-01", wacEgpValue: 3000 },
      { day: "2026-01-02", wacEgpValue: 0 },
    ])
  })

  it("since filters earlier days out while cumulative math still includes them", async () => {
    const db = fakeDb([
      // funding all
      [
        { day: "2026-01-01", usdtValue: 10000, basisEgpValue: 30000 },
      ],
      // consumption
      [],
    ])
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.wacSeriesSince("2026-01-02")
    expect(res).toEqual([])
  })

  it("empty tables → []", async () => {
    const db = fakeDb([[], []])
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.wacSeriesSince("2026-01-01")
    expect(res).toEqual([])
  })

  it("malformed row → throw", async () => {
    const db = fakeDb([
      [
        { day: "bad", usdtValue: 1000, basisEgpValue: 30000 },
      ],
      [],
    ])
    const repo = createPrismaTreasuryReportRepository(db)
    await expect(repo.wacSeriesSince("2026-01-01")).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaTreasuryReportRepository profit reporting", () => {
  it("summarySince reports revenue untouched and profit as profitShareValue when present else tradingMarginValue", async () => {
    const q = vi.fn().mockResolvedValueOnce([{ deliveredCount: 2, revenueUsdValue: 500, marginUsdValue: 80 }])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.summarySince("2026-01-01T00:00:00.000Z")

    expect(res).toEqual({ deliveredCount: 2, revenueUsdValue: 500, marginUsdValue: 80 })
    expect(String(q.mock.calls[0][0])).toContain("COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS marginUsdValue")
    expect(String(q.mock.calls[0][0])).toContain("COALESCE(SUM(priceValue - COALESCE(discountValue, 0)), 0) AS revenueUsdValue")
  })

  it("dailySeriesSince reports profit share for confirmed orders and falls back to margin for legacy", async () => {
    const q = vi.fn().mockResolvedValueOnce([
      { day: "2026-01-02", ordersCount: 2, revenueUsdValue: 300, marginUsdValue: 80, coinsSold: 5 },
      { day: "2026-01-03", ordersCount: 1, revenueUsdValue: 150, marginUsdValue: 50, coinsSold: 2 },
    ])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.dailySeriesSince("2026-01-01T00:00:00.000Z")

    expect(res).toEqual([
      { day: "2026-01-02", ordersCount: 2, revenueUsdValue: 300, marginUsdValue: 80, coinsSold: 5 },
      { day: "2026-01-03", ordersCount: 1, revenueUsdValue: 150, marginUsdValue: 50, coinsSold: 2 },
    ])
    expect(String(q.mock.calls[0][0])).toContain("COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS marginUsdValue")
    expect(String(q.mock.calls[0][0])).toContain("COALESCE(SUM(priceValue - COALESCE(discountValue, 0)), 0) AS revenueUsdValue")
  })

  it("clientSummarySince aggregates reported profit (profit share or legacy margin)", async () => {
    const q = vi.fn().mockResolvedValueOnce([
      { clientId: "c1", coinsConsumed: 10, marginUsdValue: 80 },
      { clientId: "c2", coinsConsumed: 4, marginUsdValue: 50 },
    ])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)
    const res = await repo.clientSummarySince("2026-01-01T00:00:00.000Z")

    expect(res).toEqual([
      { clientId: "c1", coinsConsumed: 10, marginUsdValue: 80 },
      { clientId: "c2", coinsConsumed: 4, marginUsdValue: 50 },
    ])
    expect(String(q.mock.calls[0][0])).toContain("COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS marginUsdValue")
  })
})

describe("createPrismaTreasuryReportRepository.productDailyMarginsSince", () => {
  it("maps rows to per-product daily margins and uses the delivered-since filter", async () => {
    const q = vi.fn().mockResolvedValueOnce([
      { productId: "p1", productName: "UC 60", day: "2026-01-02", marginUsdValue: 120 },
      { productId: "p2", productName: "UC 120", day: "2026-01-02", marginUsdValue: 80 },
      { productId: "p1", productName: "UC 60", day: "2026-01-03", marginUsdValue: 50 },
    ])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)

    const res = await repo.productDailyMarginsSince("2026-01-01T00:00:00.000Z")

    expect(res).toEqual([
      { productId: "p1", productName: "UC 60", day: "2026-01-02", marginUsdValue: 120 },
      { productId: "p2", productName: "UC 120", day: "2026-01-02", marginUsdValue: 80 },
      { productId: "p1", productName: "UC 60", day: "2026-01-03", marginUsdValue: 50 },
    ])
    const sql = String(q.mock.calls[0][0])
    expect(sql).toContain("FROM `Order`")
    expect(sql).toContain("JOIN Product p ON p.id = o.productId")
    expect(sql).toContain("status = 'DELIVERED'")
    expect(sql).toContain("createdAt >= ?")
    expect(sql).toContain("o.productId")
    expect(sql).toContain("p.name AS productName")
    expect(sql).toContain("DATE_FORMAT(o.createdAt, '%Y-%m-%d') AS day")
    expect(sql).toContain("COALESCE(SUM(COALESCE(o.profitShareValue, o.tradingMarginValue, 0)), 0) AS marginUsdValue")
    expect(sql).toContain("GROUP BY o.productId, p.name, day")
    expect(sql).toContain("ORDER BY day, o.productId")
    expect(q.mock.calls[0][1]).toEqual(new Date("2026-01-01T00:00:00.000Z"))
  })

  it("returns [] for empty rows", async () => {
    const q = vi.fn().mockResolvedValueOnce([])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)

    await expect(repo.productDailyMarginsSince("2026-01-01T00:00:00.000Z")).resolves.toEqual([])
  })

  it("coerces numeric values to safe integers", async () => {
    const q = vi.fn().mockResolvedValueOnce([
      { productId: "p1", productName: "UC 60", day: "2026-01-02", marginUsdValue: "120" },
    ])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)

    const res = await repo.productDailyMarginsSince("2026-01-01T00:00:00.000Z")

    expect(res).toEqual([{ productId: "p1", productName: "UC 60", day: "2026-01-02", marginUsdValue: 120 }])
  })

  it("rejects unsafe numeric values", async () => {
    const q = vi.fn().mockResolvedValueOnce([
      { productId: "p1", productName: "UC 60", day: "2026-01-02", marginUsdValue: 1.5 },
    ])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)

    await expect(repo.productDailyMarginsSince("2026-01-01T00:00:00.000Z")).rejects.toBeInstanceOf(RangeError)
  })

  it("rejects malformed day values", async () => {
    const q = vi.fn().mockResolvedValueOnce([
      { productId: "p1", productName: "UC 60", day: "bad", marginUsdValue: 10 },
    ])
    const db = { $queryRawUnsafe: q } as unknown as PrismaClient
    const repo = createPrismaTreasuryReportRepository(db)

    await expect(repo.productDailyMarginsSince("2026-01-01T00:00:00.000Z")).rejects.toBeInstanceOf(RangeError)
  })
})
