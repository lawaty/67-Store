import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { productSellPrice } from "@/ordering"
import { createPrismaSellPriceRepository } from "./sell-price-repository"

const base = productSellPrice({
  productId: "p1",
  levelKey: "gold",
  reservePercent: 2000,
  profitPercent: 3000,
  currency: "EGP",
  confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
})

describe("createPrismaSellPriceRepository.listByProduct", () => {
  it("lists by product ordered by levelKey and maps rows", async () => {
    const rows = [
      {
        productId: "p1",
        levelKey: "gold",
        reservePercent: 2000,
        profitPercent: 3000,
        currency: "EGP",
        confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      {
        productId: "p1",
        levelKey: "silver",
        reservePercent: 1000,
        profitPercent: 2000,
        currency: "EGP",
        confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]
    const findMany = vi.fn().mockResolvedValue(rows)
    const db = { productSellPrice: { findMany } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    const result = await repo.listByProduct("p1")
    expect(findMany).toHaveBeenCalledWith({
      where: { productId: "p1" },
      orderBy: { levelKey: "asc" },
    })
    expect(result).toEqual([
      productSellPrice(rows[0]),
      productSellPrice(rows[1]),
    ])
  })

  it("rejects blank product id", async () => {
    const db = { productSellPrice: {} } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    await expect(repo.listByProduct("  ")).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaSellPriceRepository.get", () => {
  it("maps a valid row", async () => {
    const row = {
      productId: "p1",
      levelKey: "gold",
      reservePercent: 2000,
      profitPercent: 3000,
      currency: "EGP",
      confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
    }
    const findUnique = vi.fn().mockResolvedValue(row)
    const db = { productSellPrice: { findUnique } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    const result = await repo.get("p1", "gold")
    expect(findUnique).toHaveBeenCalledWith({
      where: { productId_levelKey: { productId: "p1", levelKey: "gold" } },
    })
    expect(result).toEqual(productSellPrice(row))
  })

  it("returns null when absent", async () => {
    const findUnique = vi.fn().mockResolvedValue(null)
    const db = { productSellPrice: { findUnique } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    await expect(repo.get("p1", "gold")).resolves.toBeNull()
  })

  it("throws RangeError for a row violating domain invariants", async () => {
    const row = {
      productId: "p1",
      levelKey: "gold",
      reservePercent: 2000,
      profitPercent: -1,
      currency: "EGP",
      confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
    }
    const findUnique = vi.fn().mockResolvedValue(row)
    const db = { productSellPrice: { findUnique } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    await expect(repo.get("p1", "gold")).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaSellPriceRepository.replaceAll", () => {
  it("transactionally deletes and inserts prices", async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 })
    const createMany = vi.fn().mockResolvedValue({ count: 2 })
    const tx = { productSellPrice: { deleteMany, createMany } }
    const db = {
      $transaction: vi.fn(async (fn: any) => fn(tx)),
      productSellPrice: {},
    } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    const other = productSellPrice({
      ...base,
      levelKey: "silver",
      reservePercent: 1500,
      profitPercent: 2500,
    })

    await repo.replaceAll("p1", [base, other])

    expect(db.$transaction).toHaveBeenCalledTimes(1)
    expect(deleteMany).toHaveBeenCalledWith({ where: { productId: "p1" } })
    expect(createMany).toHaveBeenCalledWith({
      data: [
        {
          productId: "p1",
          levelKey: "gold",
          reservePercent: 2000,
          profitPercent: 3000,
          currency: "EGP",
          confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
        },
        {
          productId: "p1",
          levelKey: "silver",
          reservePercent: 1500,
          profitPercent: 2500,
          currency: "EGP",
          confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
        },
      ],
    })
  })

  it("stores and reads the percentages verbatim, including a negative reserve percent", async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 1 })
    const tx = { productSellPrice: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }), createMany } }
    const db = { $transaction: vi.fn(async (fn: any) => fn(tx)) } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    const price = productSellPrice({
      productId: "p1",
      levelKey: "gold",
      reservePercent: -300,
      profitPercent: 2500,
      currency: "USD",
      confirmedAt: new Date("2026-01-01T00:00:00.000Z"),
    })

    await repo.replaceAll("p1", [price])

    const row = (createMany.mock.calls[0] as any[])[0].data[0]
    expect(row).toMatchObject({ reservePercent: -300, profitPercent: 2500 })
    expect(row).not.toHaveProperty("costValue")
    expect(row).not.toHaveProperty("reserveValue")
    expect(row).not.toHaveProperty("profitValue")
    expect(row).not.toHaveProperty("priceValue")
  })

  it("delete-only when replacing with empty array", async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 2 })
    const createMany = vi.fn()
    const tx = { productSellPrice: { deleteMany, createMany } }
    const db = { $transaction: vi.fn(async (fn: any) => fn(tx)) } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    await repo.replaceAll("p1", [])
    expect(deleteMany).toHaveBeenCalledWith({ where: { productId: "p1" } })
    expect(createMany).not.toHaveBeenCalled()
  })

  it("rejects when any price has different productId", async () => {
    const db = { $transaction: vi.fn() } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    const other = productSellPrice({ ...base, productId: "p2" })
    await expect(repo.replaceAll("p1", [other])).rejects.toBeInstanceOf(RangeError)
  })
})

describe("createPrismaSellPriceRepository.deleteForProduct", () => {
  it("deletes by productId", async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 3 })
    const db = { productSellPrice: { deleteMany } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    await repo.deleteForProduct("p1")
    expect(deleteMany).toHaveBeenCalledWith({ where: { productId: "p1" } })
  })
})

describe("createPrismaSellPriceRepository.referencedLevelKeys", () => {
  it("returns distinct level keys in use by products of the game", async () => {
    const findMany = vi.fn().mockResolvedValue([{ levelKey: "epic" }, { levelKey: "mythic" }])
    const db = { productSellPrice: { findMany } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    const result = await repo.referencedLevelKeys!("mlbb")
    expect(findMany).toHaveBeenCalledWith({
      where: { product: { game: "mlbb" } },
      select: { levelKey: true },
      distinct: ["levelKey"],
      orderBy: { levelKey: "asc" },
    })
    expect(result).toEqual(["epic", "mythic"])
  })

  it("returns empty array when none referenced", async () => {
    const findMany = vi.fn().mockResolvedValue([])
    const db = { productSellPrice: { findMany } } as unknown as PrismaClient
    const repo = createPrismaSellPriceRepository(db)
    await expect(repo.referencedLevelKeys!("mlbb")).resolves.toEqual([])
  })
})
