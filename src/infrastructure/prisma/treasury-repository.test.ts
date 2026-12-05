import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaTreasuryRepositories } from "./treasury-repository"

function fakeDb(aggregateResult: { _sum: { usdtValue: number | null } }) {
  return {
    treasuryConsumption: {
      aggregate: vi.fn().mockResolvedValue(aggregateResult),
    },
  } as unknown as PrismaClient
}

describe("createPrismaTreasuryRepositories.consumptions.sumUsdtSince", () => {
  it("sums usdtValue for consumptions created at or after since", async () => {
    const db = {
      treasuryConsumption: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { usdtValue: 12345 } }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).consumptions
    const result = await repo.sumUsdtSince("2026-01-01T00:00:00.000Z")
    expect(result).toBe(12345)
    expect((db as any).treasuryConsumption.aggregate).toHaveBeenCalledWith({
      _sum: { usdtValue: true },
      where: { createdAt: { gte: new Date("2026-01-01T00:00:00.000Z") } },
    })
  })

  it("returns 0 when aggregate sum is null", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeDb({ _sum: { usdtValue: null } })
    ).consumptions
    await expect(repo.sumUsdtSince("2026-01-01T00:00:00.000Z")).resolves.toBe(0)
  })

  it("returns a number when aggregate sum is bigint", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeDb({ _sum: { usdtValue: 12345n as unknown as number } })
    ).consumptions
    await expect(repo.sumUsdtSince("2026-01-01T00:00:00.000Z")).resolves.toBe(12345)
  })

  it("returns 0 when aggregate sum is undefined", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeDb({ _sum: { usdtValue: undefined as unknown as number | null } })
    ).consumptions
    await expect(repo.sumUsdtSince("2026-01-01T00:00:00.000Z")).resolves.toBe(0)
  })

  it("throws for negative sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeDb({ _sum: { usdtValue: -1 } })
    ).consumptions
    await expect(repo.sumUsdtSince("2026-01-01T00:00:00.000Z")).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for malformed sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeDb({ _sum: { usdtValue: 1.5 as unknown as number } })
    ).consumptions
    await expect(repo.sumUsdtSince("2026-01-01T00:00:00.000Z")).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaTreasuryRepositories.consumptions.listRecent", () => {
  it("lists newest first with take limit and maps rows", async () => {
    const rows = [
      { id: "c1", orderId: "o1", usdtValue: 100, basisEgpValue: 5000, wacEgpValue: 4800, createdAt: new Date("2026-01-03T00:00:00.000Z") },
      { id: "c2", orderId: "o2", usdtValue: 200, basisEgpValue: 10000, wacEgpValue: 9800, createdAt: new Date("2026-01-02T00:00:00.000Z") },
    ]
    const db = {
      treasuryConsumption: {
        findMany: vi.fn().mockResolvedValue(rows),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).consumptions
    const result = await repo.listRecent(50)
    expect((db as any).treasuryConsumption.findMany).toHaveBeenCalledWith({
      orderBy: { createdAt: "desc" },
      take: 50,
    })
    expect(result).toEqual([
      { id: "c1", orderId: "o1", usdtValue: 100, basisEgpValue: 5000, wacEgpValue: 4800, createdAt: "2026-01-03T00:00:00.000Z" },
      { id: "c2", orderId: "o2", usdtValue: 200, basisEgpValue: 10000, wacEgpValue: 9800, createdAt: "2026-01-02T00:00:00.000Z" },
    ])
  })
})

function fakeFundingTotalsDb(aggregateResult: { _sum: { usdtValue: number | null; egpPaidValue: number | null } }) {
  return {
    funding: {
      aggregate: vi.fn().mockResolvedValue(aggregateResult),
    },
  } as unknown as PrismaClient
}

function fakeConsumptionTotalsDb(aggregateResult: { _sum: { usdtValue: number | null; basisEgpValue: number | null } }) {
  return {
    treasuryConsumption: {
      aggregate: vi.fn().mockResolvedValue(aggregateResult),
    },
  } as unknown as PrismaClient
}

describe("createPrismaTreasuryRepositories.fundings.totals", () => {
  it("sums usdtValue and egpPaidValue for fundings", async () => {
    const db = {
      funding: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { usdtValue: 12345, egpPaidValue: 67890 } }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    const result = await repo.totals()
    expect(result).toEqual({ usdtValue: 12345, basisEgpValue: 67890 })
    expect((db as any).funding.aggregate).toHaveBeenCalledWith({
      _sum: { usdtValue: true, egpPaidValue: true },
    })
  })

  it("converts bigint sums to numbers", async () => {
    const db = {
      funding: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { usdtValue: 12345n, egpPaidValue: 67890n } }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    await expect(repo.totals()).resolves.toEqual({ usdtValue: 12345, basisEgpValue: 67890 })
  })

  it("returns 0 for each sum when aggregate sums are null", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeFundingTotalsDb({ _sum: { usdtValue: null, egpPaidValue: null } })
    ).fundings
    await expect(repo.totals()).resolves.toEqual({ usdtValue: 0, basisEgpValue: 0 })
  })

  it("returns 0 for each sum when aggregate sums are undefined", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeFundingTotalsDb({ _sum: { usdtValue: undefined as unknown as number | null, egpPaidValue: undefined as unknown as number | null } })
    ).fundings
    await expect(repo.totals()).resolves.toEqual({ usdtValue: 0, basisEgpValue: 0 })
  })

  it("throws for negative usdtValue sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeFundingTotalsDb({ _sum: { usdtValue: -1, egpPaidValue: 100 } })
    ).fundings
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for negative egpPaidValue sum (basis)", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeFundingTotalsDb({ _sum: { usdtValue: 100, egpPaidValue: -1 } })
    ).fundings
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for fractional usdtValue sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeFundingTotalsDb({ _sum: { usdtValue: 1.5 as unknown as number, egpPaidValue: 100 } })
    ).fundings
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for fractional egpPaidValue sum (basis)", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeFundingTotalsDb({ _sum: { usdtValue: 100, egpPaidValue: 1.5 as unknown as number } })
    ).fundings
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaTreasuryRepositories.consumptions.totals", () => {
  it("sums usdtValue and basisEgpValue for all consumptions", async () => {
    const db = {
      treasuryConsumption: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { usdtValue: 12345, basisEgpValue: 67890 } }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).consumptions
    const result = await repo.totals()
    expect(result).toEqual({ usdtValue: 12345, basisEgpValue: 67890 })
    expect((db as any).treasuryConsumption.aggregate).toHaveBeenCalledWith({
      _sum: { usdtValue: true, basisEgpValue: true },
    })
  })

  it("converts bigint sums to numbers", async () => {
    const db = {
      treasuryConsumption: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { usdtValue: 12345n, basisEgpValue: 67890n } }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).consumptions
    await expect(repo.totals()).resolves.toEqual({ usdtValue: 12345, basisEgpValue: 67890 })
  })

  it("returns 0 for each sum when aggregate sums are null", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeConsumptionTotalsDb({ _sum: { usdtValue: null, basisEgpValue: null } })
    ).consumptions
    await expect(repo.totals()).resolves.toEqual({ usdtValue: 0, basisEgpValue: 0 })
  })

  it("returns 0 for each sum when aggregate sums are undefined", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeConsumptionTotalsDb({ _sum: { usdtValue: undefined as unknown as number | null, basisEgpValue: undefined as unknown as number | null } })
    ).consumptions
    await expect(repo.totals()).resolves.toEqual({ usdtValue: 0, basisEgpValue: 0 })
  })

  it("throws for negative usdtValue sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeConsumptionTotalsDb({ _sum: { usdtValue: -1, basisEgpValue: 100 } })
    ).consumptions
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for negative basisEgpValue sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeConsumptionTotalsDb({ _sum: { usdtValue: 100, basisEgpValue: -1 } })
    ).consumptions
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for fractional usdtValue sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeConsumptionTotalsDb({ _sum: { usdtValue: 1.5 as unknown as number, basisEgpValue: 100 } })
    ).consumptions
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })

  it("throws for fractional basisEgpValue sum", async () => {
    const repo = createPrismaTreasuryRepositories(
      fakeConsumptionTotalsDb({ _sum: { usdtValue: 100, basisEgpValue: 1.5 as unknown as number } })
    ).consumptions
    await expect(repo.totals()).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaTreasuryRepositories.fundings.findById", () => {
  it("returns the funding lot via findUnique", async () => {
    const row = { id: "f1", egpPaidValue: 5000, usdtValue: 100, createdAt: new Date("2026-01-01T00:00:00.000Z") }
    const db = {
      funding: {
        findUnique: vi.fn().mockResolvedValue(row),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    const result = await repo.findById("f1")
    expect((db as any).funding.findUnique).toHaveBeenCalledWith({ where: { id: "f1" } })
    expect(result).toEqual({ id: "f1", egpPaidValue: 5000, usdtValue: 100, createdAt: "2026-01-01T00:00:00.000Z" })
  })

  it("maps bigint money fields to numbers", async () => {
    const row = { id: "f1", egpPaidValue: 5000n, usdtValue: 100n, createdAt: new Date("2026-01-01T00:00:00.000Z") }
    const db = {
      funding: {
        findUnique: vi.fn().mockResolvedValue(row),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    await expect(repo.findById("f1")).resolves.toEqual({ id: "f1", egpPaidValue: 5000, usdtValue: 100, createdAt: "2026-01-01T00:00:00.000Z" })
  })

  it("returns null when missing", async () => {
    const db = {
      funding: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    await expect(repo.findById("missing")).resolves.toBeNull()
  })
})

describe("createPrismaTreasuryRepositories.fundings.append", () => {
  it("writes money fields as bigint", async () => {
    const db = {
      funding: {
        create: vi.fn().mockResolvedValue({}),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    await repo.append({ id: "f1", egpPaidValue: 5000, usdtValue: 100, createdAt: "2026-01-01T00:00:00.000Z" })
    expect((db as any).funding.create).toHaveBeenCalledWith({
      data: {
        id: "f1",
        egpPaidValue: 5000n,
        usdtValue: 100n,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    })
  })
})

describe("createPrismaTreasuryRepositories.consumptions.append", () => {
  it("writes money fields as bigint", async () => {
    const db = {
      treasuryConsumption: {
        create: vi.fn().mockResolvedValue({}),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).consumptions
    await repo.append({ id: "c1", orderId: "o1", usdtValue: 100, basisEgpValue: 5000, wacEgpValue: 4800, createdAt: "2026-01-01T00:00:00.000Z" })
    expect((db as any).treasuryConsumption.create).toHaveBeenCalledWith({
      data: {
        id: "c1",
        orderId: "o1",
        usdtValue: 100n,
        basisEgpValue: 5000n,
        wacEgpValue: 4800n,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    })
  })
})

describe("createPrismaTreasuryRepositories.fundings.remove", () => {
  it("hard-deletes via deleteMany and returns true when count > 0", async () => {
    const db = {
      funding: {
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    await expect(repo.remove("f1")).resolves.toBe(true)
    expect((db as any).funding.deleteMany).toHaveBeenCalledWith({ where: { id: "f1" } })
  })

  it("returns false when count is 0", async () => {
    const db = {
      funding: {
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
    } as unknown as PrismaClient
    const repo = createPrismaTreasuryRepositories(db).fundings
    await expect(repo.remove("missing")).resolves.toBe(false)
  })
})

describe("createPrismaTreasuryUnitOfWork", () => {
  it("locks funding rows and runs callback with tx-backed repos", async () => {
    const tx = { funding: {}, treasuryConsumption: {}, reconciliation: {}, $queryRawUnsafe: vi.fn() }
    const db = { $transaction: vi.fn(async (fn) => fn(tx)) } as any
    const { createPrismaTreasuryUnitOfWork } = await import("./treasury-repository")
    const { runInTransaction } = createPrismaTreasuryUnitOfWork(db)
    const result = await runInTransaction(async (repos) => {
      expect(repos.fundings).toBeDefined()
      return "ok"
    })
    expect(result).toBe("ok")
    expect(db.$transaction).toHaveBeenCalledOnce()
    expect(tx.$queryRawUnsafe).toHaveBeenCalledWith("SELECT id FROM `Funding` FOR UPDATE")
  })
})
