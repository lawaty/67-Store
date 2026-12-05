/**
 * Prisma adapters for `FundingRepository` and `ConsumptionRepository`,
 * persisting treasury records.
 */
import { Prisma, PrismaClient } from "@prisma/client"
import type { TreasuryRepositories } from "@/treasury"
import { Funding, funding } from "@/treasury"
import { treasuryConsumption } from "@/treasury"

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

type PrismaValue = bigint | number

function toValue(value: PrismaValue): number {
  const n = typeof value === "bigint" ? Number(value) : value
  if (!Number.isSafeInteger(n)) {
    throw new RangeError()
  }
  return n
}

function toAmountOrZero(value: PrismaValue | null | undefined): number {
  return value === null || value === undefined ? 0 : toValue(value)
}

function toFunding(row: {
  id: string
  egpPaidValue: PrismaValue
  usdtValue: PrismaValue
  createdAt: Date
}): Funding {
  return funding({
    id: row.id,
    egpPaidValue: toValue(row.egpPaidValue),
    usdtValue: toValue(row.usdtValue),
    createdAt: row.createdAt.toISOString(),
  })
}

export function createPrismaTreasuryRepositories(db: PrismaClient | Prisma.TransactionClient): TreasuryRepositories {
  return {
    fundings: {
      append: async (lot) => {
        await db.funding.create({
          data: {
            id: lot.id,
            egpPaidValue: BigInt(lot.egpPaidValue),
            usdtValue: BigInt(lot.usdtValue),
            createdAt: new Date(lot.createdAt),
          },
        })
      },
      totals: async () => {
        const agg = await db.funding.aggregate({
          _sum: { usdtValue: true, egpPaidValue: true },
        })
        const usdtValue = toAmountOrZero(agg._sum.usdtValue)
        const basisEgpValue = toAmountOrZero(agg._sum.egpPaidValue)
        assertNonNegativeSafeInteger(usdtValue)
        assertNonNegativeSafeInteger(basisEgpValue)
        return { usdtValue, basisEgpValue }
      },
      listRecent: async (limit: number) => {
        assertPositiveSafeInteger(limit)
        const rows = await db.funding.findMany({
          orderBy: { createdAt: "desc" },
          take: limit,
        })
        return rows.map((row) => toFunding(row))
      },
      findById: async (id: string) => {
        const row = await db.funding.findUnique({ where: { id } })
        if (row === null) {
          return null
        }
        return toFunding(row)
      },
      remove: async (id: string) => {
        const result = await db.funding.deleteMany({ where: { id } })
        return result.count > 0
      },
    },
    consumptions: {
      append: async (consumption) => {
        await db.treasuryConsumption.create({
          data: {
            id: consumption.id,
            orderId: consumption.orderId,
            usdtValue: BigInt(consumption.usdtValue),
            basisEgpValue: BigInt(consumption.basisEgpValue),
            wacEgpValue: BigInt(consumption.wacEgpValue),
            createdAt: new Date(consumption.createdAt),
          },
        })
      },
      findByOrder: async (orderId: string) => {
        const row = await db.treasuryConsumption.findUnique({ where: { orderId } })
        if (row === null) {
          return null
        }
        return treasuryConsumption({
          id: row.id,
          orderId: row.orderId,
          usdtValue: toValue(row.usdtValue),
          basisEgpValue: toValue(row.basisEgpValue),
          wacEgpValue: toValue(row.wacEgpValue),
          createdAt: row.createdAt.toISOString(),
        })
      },
      totals: async () => {
        const agg = await db.treasuryConsumption.aggregate({
          _sum: { usdtValue: true, basisEgpValue: true },
        })
        const usdtValue = toAmountOrZero(agg._sum.usdtValue)
        const basisEgpValue = toAmountOrZero(agg._sum.basisEgpValue)
        assertNonNegativeSafeInteger(usdtValue)
        assertNonNegativeSafeInteger(basisEgpValue)
        return { usdtValue, basisEgpValue }
      },
      sumUsdtSince: async (since: string) => {
        const agg = await db.treasuryConsumption.aggregate({
          _sum: { usdtValue: true },
          where: { createdAt: { gte: new Date(since) } },
        })
        const sum = agg._sum.usdtValue
        if (sum === null || sum === undefined) {
          return 0
        }
        const value = toValue(sum)
        assertNonNegativeSafeInteger(value)
        return value
      },
      listRecent: async (limit: number) => {
        const rows = await db.treasuryConsumption.findMany({ orderBy: { createdAt: "desc" }, take: limit })
        return rows.map((row) =>
          treasuryConsumption({
            id: row.id,
            orderId: row.orderId,
            usdtValue: toValue(row.usdtValue),
            basisEgpValue: toValue(row.basisEgpValue),
            wacEgpValue: toValue(row.wacEgpValue),
            createdAt: row.createdAt.toISOString(),
          }),
        )
      },
    },
  }
}

export function createPrismaTreasuryUnitOfWork(db: PrismaClient): {
  runInTransaction: <T>(fn: (repos: TreasuryRepositories) => Promise<T>) => Promise<T>
} {
  return {
    runInTransaction: (fn) =>
      db.$transaction(async (tx) => {
        // Serialize treasury mutations: lock every funding row for the
        // duration of the transaction. Consumptions all read the funding
        // totals, so they queue here instead of both passing the guard.
        await tx.$queryRawUnsafe("SELECT id FROM `Funding` FOR UPDATE")
        return fn(createPrismaTreasuryRepositories(tx))
      }),
  }
}
