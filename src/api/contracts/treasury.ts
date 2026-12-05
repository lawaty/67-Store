/**
 * Defines the treasury dashboard read-model boundary shape returned to back-office clients.
 * Money-related values are carried as integer value units per currency, except treasury USDT
 * quantities which are milli-USDT (1 USDT = 1000).
 */
export type TreasuryConsumptionDto = {
  readonly id: string
  readonly orderId: string
  readonly usdtValue: number
  readonly basisEgpValue: number
  readonly wacEgpValue: number
  readonly createdAt: string
}
export type ProductReserveSummaryDto = {
  readonly productId: string
  readonly productName: string
  readonly currency: string
  readonly balanceValue: number
  readonly ceilingValue: number
  readonly headroomValue: number
  readonly overflowTotalValue: number
}
export type TreasuryDashboardDto = {
  readonly balance: { readonly usdValue: number; readonly egpValue: number } | null
  readonly balanceAt: string | null
  readonly balanceError: boolean
  readonly p2pEgpPerUsdtValue: number | null
  readonly p2pMaxEgpPerUsdtValue: number | null
  readonly recordedUsdtValue: number
  readonly recordedBasisEgpValue: number
  readonly wacEgpValue: number
  readonly freeUsdtValue: number
  readonly availableUsdtValue: number
  readonly depositRates: readonly { readonly currency: string; readonly rateValue: number }[]
  readonly fundings: readonly { readonly id: string; readonly egpPaidValue: number; readonly usdtValue: number; readonly createdAt: string }[]
  readonly deposits: readonly { readonly id: string; readonly clientId: string; readonly currency: string; readonly amountValue: number; readonly rateValue: number; readonly coins: number; readonly wacEgpValue: number; readonly egpValue: number; readonly createdAt: string }[]
  readonly consumptions: readonly TreasuryConsumptionDto[]
  readonly reserves: readonly ProductReserveSummaryDto[]
}
