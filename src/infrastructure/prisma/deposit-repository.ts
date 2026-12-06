/**
 * Prisma adapter for `DepositRepository`: records deposits and computes the
 * coin WAC, summing EGP value units and coins in one aggregate query.
 */
import type { PrismaClient } from "@prisma/client"
import { DepositRepository } from "@/treasury"
import { deposit } from "@/treasury"
import { isoMinorFromMilli, milliFromIsoMinor, type CurrencyCode } from "@/shared/money"

function assertPositiveSafeInteger(n: number): void {
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new RangeError()
  }
}

function assertNonNegativeSafeInteger(n: number): void {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError()
  }
}

export function createPrismaDepositRepository(db: PrismaClient): DepositRepository {
  const toDomain = (row: any) => {
    const currency = row.currency as CurrencyCode
    return deposit({
      id: row.id,
      clientId: row.clientId,
      currency,
      amountValue: milliFromIsoMinor(row.amountValue, currency),
      rateValue: milliFromIsoMinor(row.rateValue, currency),
      coins: row.coins,
      wacEgpValue: row.wacEgpValue,
      egpValue: row.egpValue,
      createdAt: row.createdAt.toISOString(),
    })
  }

  return {
    append: async (d) => {
      const currency = d.currency as CurrencyCode
      await db.deposit.create({
        data: {
          id: d.id,
          clientId: d.clientId,
          currency: d.currency,
          amountValue: isoMinorFromMilli(d.amountValue, currency),
          rateValue: isoMinorFromMilli(d.rateValue, currency),
          coins: d.coins,
          wacEgpValue: d.wacEgpValue,
          egpValue: d.egpValue,
          createdAt: new Date(d.createdAt),
        },
      })
    },
    list: async () => {
      const rows = await db.deposit.findMany({ orderBy: { createdAt: "asc" } })
      return rows.map(toDomain)
    },
    listByClient: async (clientId: string, limit: number) => {
      assertPositiveSafeInteger(limit)
      // Customer-facing funding history is global across treasuries.
      const rows = await db.deposit.findMany({
        where: { clientId },
        orderBy: { createdAt: "asc" },
        take: limit,
      })
      return rows.map(toDomain)
    },
    listRecent: async (limit: number) => {
      assertPositiveSafeInteger(limit)
      const rows = await db.deposit.findMany({ orderBy: { createdAt: "desc" }, take: limit })
      return rows.map(toDomain)
    },
    listSince: async (since: string) => {
      const rows = await db.deposit.findMany({
        where: { createdAt: { gte: new Date(since) } },
        orderBy: { createdAt: "asc" },
      })
      return rows.map(toDomain)
    },
    coinWacEgpValue: async () => {
      const agg = await db.deposit.aggregate({
        _sum: { egpValue: true, coins: true },
      })
      const egpSum = agg._sum.egpValue
      const coinsSum = agg._sum.coins
      if (egpSum === null || egpSum === undefined || coinsSum === null || coinsSum === undefined) {
        return 0
      }
      assertNonNegativeSafeInteger(egpSum)
      assertNonNegativeSafeInteger(coinsSum)
      if (coinsSum === 0) return 0
      return Math.floor(egpSum / coinsSum + 0.5)
    },
  }
}
