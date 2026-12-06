/**
 * Prisma adapter for `ProductRepository`: upserts products in a transaction
 * and manages active listings per game with soft-deactivation.
 */
import { PrismaClient } from "@prisma/client"
import { CostHistoryReader, ProductRepository, type ProductCostHistoryRow } from "@/catalogue"
import { Product, product } from "@/catalogue"
import { money, CurrencyCode, ceilUsdMilliToMinor, isoMinorFromMilli, milliFromIsoMinor } from "../../shared/money"

function safePositiveInt(value: unknown, name: string): number {
  const n = typeof value === "bigint" ? Number(value) : Number(value)
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new RangeError(`${name} must be a safe positive integer`)
  }
  return n
}

function toProduct(r: {
  id: string
  distributorId: string
  name: string
  costValue: number
  amountValue: number | null
  currency: string
  game: string
  active: boolean
  syncedAt: Date | null
}): Product {
  const currency = r.currency as CurrencyCode
  const costValue = r.amountValue ?? milliFromIsoMinor(r.costValue, currency)
  return product({
    id: r.id,
    distributorId: r.distributorId,
    name: r.name,
    cost: money(costValue, currency),
    game: r.game,
    active: r.active,
    syncedAt: r.syncedAt ?? undefined,
    costValue,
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
              costValue: ceilUsdMilliToMinor(p.cost.value),
              amountValue: p.cost.value,
              currency: p.cost.currency,
              active: true,
              syncedAt: new Date(),
            },
            update: {
              name: p.name,
              costValue: ceilUsdMilliToMinor(p.cost.value),
              amountValue: p.cost.value,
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
        return toProduct(row)
      })
    },
    listActive: async (game: string) => {
      const rows = await db.product.findMany({
        where: { game, active: true },
        orderBy: { costValue: "asc" },
      })
      return rows.map(toProduct)
    },
    listAll: async (game: string) => {
      const rows = await db.product.findMany({
        where: { game },
        orderBy: [{ distributorId: "asc" }, { name: "asc" }],
      })
      return rows.map(toProduct)
    },
    findByIds: async (ids: readonly string[]) => {
      const uniqueIds = [...new Set(ids)]
      if (uniqueIds.length === 0) {
        return []
      }
      const rows = await db.product.findMany({
        where: { id: { in: uniqueIds } },
      })
      return rows.map(toProduct).sort((a, b) => a.id.localeCompare(b.id))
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
      await db.productCostHistory.createMany({
        data: rows.map((r) => ({
          ...r,
          costValue: ceilUsdMilliToMinor(r.costValue),
          amountValue: r.amountValue ?? r.costValue,
        })),
      })
    },
    listCostChangesSince: async (lastIndexedAt) => {
      if (lastIndexedAt === null) {
        return []
      }
      const rows = await db.$queryRawUnsafe(
        `SELECT p.id AS productId, p.currency AS currency, p.costValue AS currentCostValue, (
          SELECT h.costValue
          FROM \`ProductCostHistory\` h
          WHERE h.productId = p.id AND h.recordedAt <= ?
          ORDER BY h.recordedAt DESC, h.id DESC
          LIMIT 1
        ) AS previousCostValue
        FROM \`Product\` p
        WHERE p.active = true
        HAVING previousCostValue IS NOT NULL`,
        new Date(lastIndexedAt),
      ) as Array<{ productId: string; currency: unknown; previousCostValue: unknown; currentCostValue: unknown }>
      return rows.map((r) => {
        const currency = String(r.currency) as CurrencyCode
        return {
          productId: String(r.productId),
          previousCostValue: milliFromIsoMinor(safePositiveInt(r.previousCostValue, "previousCostValue"), currency),
          currentCostValue: milliFromIsoMinor(safePositiveInt(r.currentCostValue, "currentCostValue"), currency),
        }
      })
    },
    listByProduct: async (productId: string, limit: number) => {
      const rows = await db.productCostHistory.findMany({
        where: { productId },
        orderBy: { recordedAt: "desc" },
        take: limit,
      })
      return rows.map((r) => ({
        id: r.id,
        productId: r.productId,
        costValue: r.costValue,
        amountValue: r.amountValue,
        currency: r.currency,
        recordedAt: r.recordedAt,
      })) as readonly ProductCostHistoryRow[]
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
