import type { PrismaClient } from "@prisma/client"
import type { SellPriceRepository } from "@/ordering"
import { productSellPrice } from "@/ordering"

function requireNonBlankString(value: string): string {
  if (typeof value !== "string") {
    throw new RangeError()
  }
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new RangeError()
  }
  return trimmed
}

export function createPrismaSellPriceRepository(db: PrismaClient): SellPriceRepository {
  const toSellPrice = (row: {
    productId: string
    levelKey: string
    reservePercent: number
    profitPercent: number
    currency: string
    confirmedAt: Date
  }) => {
    return productSellPrice({
      productId: row.productId,
      levelKey: row.levelKey,
      reservePercent: row.reservePercent,
      profitPercent: row.profitPercent,
      currency: row.currency,
      confirmedAt: row.confirmedAt,
    })
  }

  return {
    listByProduct: async (productId) => {
      const id = requireNonBlankString(productId)
      const rows = await db.productSellPrice.findMany({
        where: { productId: id },
        orderBy: { levelKey: "asc" },
      })
      return rows.map(toSellPrice)
    },
    get: async (productId, levelKey) => {
      const id = requireNonBlankString(productId)
      const key = requireNonBlankString(levelKey)
      const row = await db.productSellPrice.findUnique({
        where: { productId_levelKey: { productId: id, levelKey: key } },
      })
      return row === null ? null : toSellPrice(row)
    },
    replaceAll: async (productId, prices) => {
      const id = requireNonBlankString(productId)
      for (const p of prices) {
        if (requireNonBlankString(p.productId) !== id) {
          throw new RangeError()
        }
      }
      await db.$transaction(async (tx) => {
        await tx.productSellPrice.deleteMany({ where: { productId: id } })
        if (prices.length === 0) {
          return
        }
        await tx.productSellPrice.createMany({
          data: prices.map((p) => ({
            productId: id,
            levelKey: requireNonBlankString(p.levelKey),
            reservePercent: p.reservePercent,
            profitPercent: p.profitPercent,
            currency: requireNonBlankString(p.currency),
            ...(p.confirmedAt !== undefined && p.confirmedAt !== null
              ? { confirmedAt: new Date(p.confirmedAt) }
              : {}),
          })),
        })
      })
    },
    deleteForProduct: async (productId) => {
      const id = requireNonBlankString(productId)
      await db.productSellPrice.deleteMany({ where: { productId: id } })
    },
    referencedLevelKeys: async (game) => {
      const g = requireNonBlankString(game)
      const rows = await db.productSellPrice.findMany({
        where: { product: { game: g } },
        select: { levelKey: true },
        distinct: ["levelKey"],
        orderBy: { levelKey: "asc" },
      })
      return rows.map((r) => r.levelKey)
    },
  }
}
