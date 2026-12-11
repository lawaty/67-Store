/**
 * Exposes per-product weekly gross-margin rollups by aggregating daily margin
 * points into UTC Monday-start weeks.
 */
import type { ProductDailyMargin } from "@/treasury/ports/report-repository"

export type { ProductDailyMargin }

export type ProductWeeklyMargin = {
  productId: string
  productName: string
  weekStart: string
  marginUsdValue: number
}

function toUtcDayString(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function parseUtcDay(day: string): Date {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new RangeError(`Invalid day: ${day}`)
  }
  const d = new Date(day + "T00:00:00.000Z")
  if (Number.isNaN(d.getTime()) || toUtcDayString(d) !== day) {
    throw new RangeError(`Invalid day: ${day}`)
  }
  return d
}

function mondayOfWeekUtc(day: Date): string {
  const d = new Date(day.getTime())
  const dayOfWeek = d.getUTCDay() // 0=Sun..6=Sat
  const diff = (dayOfWeek + 6) % 7 // days since Monday
  d.setUTCDate(d.getUTCDate() - diff)
  return toUtcDayString(d)
}

export function rollUpWeeklyByProduct(
  points: ReadonlyArray<ProductDailyMargin>,
): ProductWeeklyMargin[] {
  const totals = new Map<string, ProductWeeklyMargin>()
  const nameByProductId = new Map<string, string>()

  for (const point of points) {
    const productName = String(point.productName)
    const existingName = nameByProductId.get(point.productId)
    if (existingName === undefined) {
      nameByProductId.set(point.productId, productName)
    } else if (existingName !== productName) {
      throw new RangeError(`Conflicting productName for productId: ${point.productId}`)
    }

    const dayDate = parseUtcDay(point.day)
    const weekStart = mondayOfWeekUtc(dayDate)
    const key = `${point.productId}\u0000${weekStart}`
    const existing = totals.get(key)
    if (existing) {
      totals.set(key, {
        productId: existing.productId,
        productName: existing.productName,
        weekStart: existing.weekStart,
        marginUsdValue: existing.marginUsdValue + point.marginUsdValue,
      })
    } else {
      totals.set(key, {
        productId: point.productId,
        productName,
        weekStart,
        marginUsdValue: point.marginUsdValue,
      })
    }
  }

  return Array.from(totals.values()).sort((a, b) => {
    if (a.weekStart < b.weekStart) return -1
    if (a.weekStart > b.weekStart) return 1
    if (a.productId < b.productId) return -1
    if (a.productId > b.productId) return 1
    return 0
  })
}
