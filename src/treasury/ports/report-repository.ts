/**
 * Declares treasury reporting queries for order summaries and daily/WAC time
 * series since a given timestamp.
 */
import type { DailySeriesPoint } from "@/treasury/domain/report"

export type OrderSummarySince = { readonly deliveredCount: number; readonly revenueUsdValue: number; readonly marginUsdValue: number }
export type WacSeriesPoint = { readonly day: string; readonly wacEgpValue: number }

export type ClientSummarySince = {
  readonly clientId: string
  readonly coinsConsumed: number
  readonly marginUsdValue: number
}

export type ProductDailyMargin = {
  productId: string
  productName: string
  day: string
  marginUsdValue: number
}

export interface TreasuryReportRepository {
  summarySince(since: string): Promise<OrderSummarySince>
  dailySeriesSince(since: string): Promise<readonly DailySeriesPoint[]>
  wacSeriesSince(since: string): Promise<readonly WacSeriesPoint[]>
  clientSummarySince(since: string): Promise<readonly ClientSummarySince[]>
  productDailyMarginsSince(since: string): Promise<readonly ProductDailyMargin[]>
}
