/**
 * Treasury report domain type: a single UTC-day aggregate used by the
 * report port and application series filler. Shape is stable so persistence
 * and consumers stay unchanged.
 */
export type DailySeriesPoint = {
  readonly day: string
  readonly ordersCount: number
  readonly revenueUsdValue: number
  readonly marginUsdValue: number
  readonly coinsSold: number
}
