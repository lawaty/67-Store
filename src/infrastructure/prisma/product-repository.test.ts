import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaProductRepository } from "./product-repository"
import { money } from "@/shared/money"

function fakeDb(rows: unknown[] = []) {
  return {
    product: {
      findMany: vi.fn().mockResolvedValue(rows),
    },
  } as unknown as PrismaClient
}

describe("createPrismaProductRepository.findByIds", () => {
  it("returns [] for empty input without querying", async () => {
    const db = fakeDb()
    const repo = createPrismaProductRepository(db)

    await expect(repo.findByIds([])).resolves.toEqual([])
    expect((db as any).product.findMany).not.toHaveBeenCalled()
  })

  it("maps found rows through the same product mapping", async () => {
    const syncedAt = new Date("2026-01-01T00:00:00.000Z")
    const db = fakeDb([
      {
        id: "mlbb:86",
        distributorId: "d1",
        name: "86 Diamonds",
        costValue: 100,
        amountValue: 1000,
        currency: "USD",
        game: "mlbb",
        active: true,
        syncedAt,
      },
    ])
    const repo = createPrismaProductRepository(db)

    const result = await repo.findByIds(["mlbb:86"])

    expect((db as any).product.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["mlbb:86"] } },
    })
    expect(result).toEqual([
      {
        id: "mlbb:86",
        distributorId: "d1",
        name: "86 Diamonds",
        cost: money(1000, "USD"),
        game: "mlbb",
        active: true,
        syncedAt,
        costValue: 1000,
      },
    ])
  })

  it("omits unknown ids and ignores duplicate ids deterministically", async () => {
    const db = fakeDb([
      {
        id: "mlbb:86",
        distributorId: "d1",
        name: "86 Diamonds",
        costValue: 100,
        amountValue: 1000,
        currency: "USD",
        game: "mlbb",
        active: true,
        syncedAt: null,
      },
    ])
    const repo = createPrismaProductRepository(db)

    const result = await repo.findByIds(["mlbb:86", "missing", "mlbb:86"])

    expect((db as any).product.findMany).toHaveBeenCalledWith({
      where: { id: { in: ["mlbb:86", "missing"] } },
    })
    expect(result.map((p) => p.id)).toEqual(["mlbb:86"])
  })
})
