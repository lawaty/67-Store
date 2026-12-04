/**
 * Prisma adapter for `ProductRepository`: upserts products in a transaction
 * and manages active listings per game with soft-deactivation.
 */
import { PrismaClient } from "@prisma/client"
import { CostHistoryReader, ProductRepository } from "@/catalogue"
import { Product, product } from "@/catalogue"
import { money, CurrencyCode } from "../../shared/money"

function safePositiveInt(value: unknown, name: string): number {
  const n = typeof value === "bigint" ? Number(value) : Number(value)
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new RangeError(`${name} must be a safe positive integer`)
  }
  return n
}

function toDomain(r: { id: string; distributorId: string; name: string; costMinor: number; currency: string; game: string; active: boolean; syncedAt: Date }): Product {
  return product({
    id: r.id,
    distributorId: r.distributorId,
    name: r.name,
    cost: money(r.costMinor, r.currency as CurrencyCode),
    game: r.game,
    active: r.active,
    syncedAt: r.syncedAt,
  })
}

export function createPrismaProductRepository(db: PrismaClient): ProductRepository & CostHistoryReader {
  return {
    upsertMany: async (products: readonly Product[]) => {
      if (products.length === 0) {
        return []
      }
      await db.$transaction(
        products.map((p) => {
          const game = p.id.includes(":") ? p.id.split(":")[0] : p.game
          return db.product.upsert({
            where: { game_distributorId: { game, distributorId: p.distributorId } },
            create: {
              game,
              distributorId: p.distributorId,
              name: p.name,
              costMinor: p.cost.minor,
              currency: p.cost.currency,
              active: true,
              syncedAt: new Date(),
            },
            update: {
              name: p.name,
              costMinor: p.cost.minor,
              currency: p.cost.currency,
              active: true,
              syncedAt: new Date(),
            },
          })
        })
      )
      const rows = await db.product.findMany({
        where: {
          OR: products.map((p) => {
            const game = p.id.includes(":") ? p.id.split(":")[0] : p.game
            return { game, distributorId: p.distributorId }
          }),
        },
      })
      const byKey = new Map(rows.map((r) => [`${r.game}:${r.distributorId}`, r]))
      return products.map((p) => {
        const game = p.id.includes(":") ? p.id.split(":")[0] : p.game
        const row = byKey.get(`${game}:${p.distributorId}`)
        if (!row) throw new Error(`Persisted product missing for ${game}:${p.distributorId}`)
        return toDomain(row)
      })
    },
    listActive: async (game: string) => {
      const rows = await db.product.findMany({
        where: { game, active: true },
        orderBy: { costMinor: "asc" },
      })
      return rows.map(toDomain)
    },
    listAll: async (game: string) => {
      const rows = await db.product.findMany({
        where: { game },
        orderBy: [{ distributorId: "asc" }, { name: "asc" }],
      })
      return rows.map(toDomain)
    },
    deactivateExcept: async (game: string, keepIds: readonly string[]) => {
      const result = await db.product.updateMany({
        where: { game, active: true, id: { notIn: [...keepIds] } },
        data: { active: false },
      })
      return result.count
    },
    appendCostHistory: async (rows) => {
      if (rows.length === 0) {
        return
      }
      await db.productCostHistory.createMany({ data: rows.map((r) => ({ ...r })) })
    },
    listCostChangesSince: async (lastIndexedAt) => {
      if (lastIndexedAt === null) {
        return []
      }
      const rows = await db.$queryRawUnsafe(
        `SELECT p.id AS productId, p.costMinor AS currentCostMinor, (
          SELECT h.costMinor
          FROM \`ProductCostHistory\` h
          WHERE h.productId = p.id AND h.recordedAt <= ?
          ORDER BY h.recordedAt DESC, h.id DESC
          LIMIT 1
        ) AS previousCostMinor
        FROM \`Product\` p
        WHERE p.active = true
        HAVING previousCostMinor IS NOT NULL`,
        new Date(lastIndexedAt),
      ) as Array<{ productId: string; previousCostMinor: unknown; currentCostMinor: unknown }>
      return rows.map((r) => ({
        productId: String(r.productId),
        previousCostMinor: safePositiveInt(r.previousCostMinor, "previousCostMinor"),
        currentCostMinor: safePositiveInt(r.currentCostMinor, "currentCostMinor"),
      }))
    },
    latestCostRecordedAt: async () => {
      const result = await db.productCostHistory.aggregate({
        _max: { recordedAt: true },
      })
      const max = result._max.recordedAt
      return max ? max.toISOString() : null
    },
  }
}
