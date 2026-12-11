/**
 * Prisma adapter for `TreasuryReportRepository`: daily P2P/WAC series and the
 * treasury summary. The WAC series merges funding and consumption per day into
 * a cumulative curve.
 */
import type { PrismaClient } from "@prisma/client"
import { DailySeriesPoint } from "@/treasury"
import { ClientSummarySince, OrderSummarySince, ProductDailyMargin, TreasuryReportRepository, WacSeriesPoint } from "@/treasury"
import { wacEgpValue } from "@/treasury"

function toUtcDayString(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function isValidISODateString(s: string): boolean {
  if (typeof s !== "string") {
    return false
  }
  const trimmed = s.trim()
  if (trimmed.length === 0) {
    return false
  }
  const d = new Date(trimmed)
  if (Number.isNaN(d.getTime())) {
    return false
  }
  return true
}

export function createPrismaTreasuryReportRepository(db: PrismaClient): TreasuryReportRepository {
  // Determine Order table name from prisma/schema.prisma (model Order, no @@map) and migrations (CREATE TABLE `Order`) -> table name is `Order`
  const orderTableName = "Order"

  return {
    summarySince: async (since: string): Promise<OrderSummarySince> => {
      try {
        const query = `SELECT COUNT(*) AS deliveredCount, COALESCE(SUM(priceValue - COALESCE(discountValue, 0)), 0) AS revenueUsdValue, COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS marginUsdValue FROM \`${orderTableName}\` WHERE status = 'DELIVERED' AND createdAt >= ?`
        const rows = await db.$queryRawUnsafe(query, new Date(since)) as Array<any>
        const r = rows[0] ?? {}
        const deliveredCount = Number(r.deliveredCount ?? 0)
        const revenueUsdValue = Number(r.revenueUsdValue ?? 0)
        const marginUsdValue = Number(r.marginUsdValue ?? 0)
        if (!Number.isSafeInteger(deliveredCount) || deliveredCount < 0 || !Number.isSafeInteger(revenueUsdValue) || revenueUsdValue < 0 || !Number.isSafeInteger(marginUsdValue) || marginUsdValue < 0) {
          throw new RangeError()
        }
        return { deliveredCount, revenueUsdValue, marginUsdValue }
      } catch (e) {
        throw e
      }
    },
    dailySeriesSince: async (since: string): Promise<readonly DailySeriesPoint[]> => {
      try {
        const query = `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS day, COUNT(*) AS ordersCount, COALESCE(SUM(priceValue - COALESCE(discountValue, 0)), 0) AS revenueUsdValue, COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS marginUsdValue, COALESCE(SUM(COALESCE(coinsConsumed, 0)), 0) AS coinsSold FROM \`${orderTableName}\` WHERE status = 'DELIVERED' AND createdAt >= ? GROUP BY day ORDER BY day`
        const rows = await db.$queryRawUnsafe(query, new Date(since)) as Array<any>
        const result: DailySeriesPoint[] = []
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i]
          const day = String(r.day)
          const ordersCount = Number(r.ordersCount)
          const revenueUsdValue = Number(r.revenueUsdValue)
          const marginUsdValue = Number(r.marginUsdValue)
          const coinsSold = Number(r.coinsSold)
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
            throw new RangeError()
          }
          if (!Number.isSafeInteger(ordersCount) || ordersCount < 0 || !Number.isSafeInteger(revenueUsdValue) || revenueUsdValue < 0 || !Number.isSafeInteger(marginUsdValue) || marginUsdValue < 0 || !Number.isSafeInteger(coinsSold) || coinsSold < 0) {
            throw new RangeError()
          }
          result.push(Object.freeze({ day, ordersCount, revenueUsdValue, marginUsdValue, coinsSold }))
        }
        return result
      } catch (e) {
        throw e
      }
    },
    clientSummarySince: async (since: string): Promise<readonly ClientSummarySince[]> => {
      try {
        const query = `SELECT clientId, COALESCE(SUM(COALESCE(coinsConsumed, 0)), 0) AS coinsConsumed, COALESCE(SUM(COALESCE(profitShareValue, tradingMarginValue, 0)), 0) AS marginUsdValue FROM \`${orderTableName}\` WHERE status = 'DELIVERED' AND createdAt >= ? GROUP BY clientId`
        const rows = await db.$queryRawUnsafe(query, new Date(since)) as Array<any>
        const result: Array<{ clientId: string; coinsConsumed: number; marginUsdValue: number }> = []
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i]
          const clientId = String(r.clientId)
          const coinsConsumed = Number(r.coinsConsumed)
          const marginUsdValue = Number(r.marginUsdValue)
          if (!Number.isSafeInteger(coinsConsumed) || coinsConsumed < 0 || !Number.isSafeInteger(marginUsdValue) || marginUsdValue < 0) {
            throw new RangeError()
          }
          result.push(Object.freeze({ clientId, coinsConsumed, marginUsdValue }))
        }
        return result
      } catch (e) {
        throw e
      }
    },
    productDailyMarginsSince: async (since: string): Promise<readonly ProductDailyMargin[]> => {
      try {
        const query = `SELECT o.productId, p.name AS productName, DATE_FORMAT(o.createdAt, '%Y-%m-%d') AS day, COALESCE(SUM(COALESCE(o.profitShareValue, o.tradingMarginValue, 0)), 0) AS marginUsdValue FROM \`${orderTableName}\` o JOIN Product p ON p.id = o.productId WHERE o.status = 'DELIVERED' AND o.createdAt >= ? GROUP BY o.productId, p.name, day ORDER BY day, o.productId`
        const rows = await db.$queryRawUnsafe(query, new Date(since)) as Array<any>
        const result: ProductDailyMargin[] = []
        for (let i = 0; i < rows.length; i++) {
          const r = rows[i]
          const productId = String(r.productId)
          const productName = String(r.productName)
          const day = String(r.day)
          const marginUsdValue = Number(r.marginUsdValue)
          if (productName.length === 0) {
            throw new RangeError()
          }
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
            throw new RangeError()
          }
          if (!Number.isSafeInteger(marginUsdValue) || marginUsdValue < 0) {
            throw new RangeError()
          }
          result.push(Object.freeze({ productId, productName, day, marginUsdValue }))
        }
        return result
      } catch (e) {
        throw e
      }
    },
    wacSeriesSince: async (since: string): Promise<readonly WacSeriesPoint[]> => {
      if (!isValidISODateString(since)) {
        throw new RangeError()
      }
      const sinceDate = new Date(since.trim())
      const sinceDay = toUtcDayString(sinceDate)

      const fundingQuery = `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS day, COALESCE(SUM(usdtValue), 0) AS usdtValue, COALESCE(SUM(egpPaidValue), 0) AS basisEgpValue FROM \`Funding\` GROUP BY day ORDER BY day`
      const consumptionQuery = `SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') AS day, COALESCE(SUM(usdtValue), 0) AS usdtValue, COALESCE(SUM(basisEgpValue), 0) AS basisEgpValue FROM \`TreasuryConsumption\` GROUP BY day ORDER BY day`

      const fundingRows = (await db.$queryRawUnsafe(fundingQuery)) as Array<any>
      const consumptionRows = (await db.$queryRawUnsafe(consumptionQuery)) as Array<any>

      const fundingByDay = new Map<string, { usdtValue: number; basisEgpValue: number }>()
      for (let i = 0; i < fundingRows.length; i++) {
        const r = fundingRows[i]
        const day = String(r.day)
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
          throw new RangeError()
        }
        const usdtValue = Number(r.usdtValue)
        const basisEgpValue = Number(r.basisEgpValue)
        if (!Number.isSafeInteger(usdtValue) || usdtValue < 0 || !Number.isSafeInteger(basisEgpValue) || basisEgpValue < 0) {
          throw new RangeError()
        }
        fundingByDay.set(day, { usdtValue, basisEgpValue })
      }

      const consumptionByDay = new Map<string, { usdtValue: number; basisEgpValue: number }>()
      for (let i = 0; i < consumptionRows.length; i++) {
        const r = consumptionRows[i]
        const day = String(r.day)
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
          throw new RangeError()
        }
        const usdtValue = Number(r.usdtValue)
        const basisEgpValue = Number(r.basisEgpValue)
        if (!Number.isSafeInteger(usdtValue) || usdtValue < 0 || !Number.isSafeInteger(basisEgpValue) || basisEgpValue < 0) {
          throw new RangeError()
        }
        consumptionByDay.set(day, { usdtValue, basisEgpValue })
      }

      const allDaysSet = new Set<string>()
      for (const d of fundingByDay.keys()) allDaysSet.add(d)
      for (const d of consumptionByDay.keys()) allDaysSet.add(d)
      const allDays = Array.from(allDaysSet).sort()

      let accFundingUsdt = 0
      let accFundingBasis = 0
      let accConsumedUsdt = 0
      const result: WacSeriesPoint[] = []
      for (let i = 0; i < allDays.length; i++) {
        const day = allDays[i]
        const f = fundingByDay.get(day)
        const c = consumptionByDay.get(day)
        if (f) {
          accFundingUsdt = accFundingUsdt + f.usdtValue
          accFundingBasis = accFundingBasis + f.basisEgpValue
        }
        if (c) {
          accConsumedUsdt = accConsumedUsdt + c.usdtValue
        }
        const remainingUsdt = accFundingUsdt - accConsumedUsdt
        if (
          !Number.isSafeInteger(accFundingUsdt) ||
          !Number.isSafeInteger(accFundingBasis) ||
          !Number.isSafeInteger(accConsumedUsdt) ||
          remainingUsdt < 0
        ) {
          throw new RangeError()
        }
        if (day < sinceDay) {
          continue
        }
        // WAC is funding-derived: a consumption-only day cannot move it.
        const wac =
          remainingUsdt === 0
            ? 0
            : wacEgpValue({ usdtValue: accFundingUsdt, basisEgpValue: accFundingBasis })
        result.push(Object.freeze({ day, wacEgpValue: wac }))
      }
      return result
    },
  }
}
