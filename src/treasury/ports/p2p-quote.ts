/**
 * Anti-corruption boundary for P2P USDT/EGP pricing, defining quote/provider
 * shapes with per-method (bank transfer/Vodafone Cash) fields and rate metadata.
 * Rate/range/stat values are milli-EGP per 1 USDT (1/1000 major); field names
 * keep *Value for compatibility in this unit.
 */
export type P2pRateSource = "binance-p2p" | "settings:manual" | "settings:last-known"

/** Values are milli-EGP per 1 USDT. */
export type P2pPriceRange = {
  readonly minEgpPerUsdtValue: number
  readonly avgEgpPerUsdtValue: number
  readonly maxEgpPerUsdtValue: number
  readonly adCount: number
  readonly priceSumValue?: number
  readonly stdDevEgpPerUsdtValue?: number
  readonly outlierCount?: number
}

/** Values are milli-EGP per 1 USDT. */
export type P2pFetchStats = {
  readonly minEgpPerUsdtValue: number
  readonly maxEgpPerUsdtValue: number
  readonly avgEgpPerUsdtValue: number
  readonly offerCount: number
  readonly priceSumValue: number
  readonly sumSquaresValue: number
  readonly stdDevEgpPerUsdtValue: number
  readonly outlierCount: number
}

/** Rate values are milli-EGP per 1 USDT. */
export type P2pRate = {
  readonly egpPerUsdtValue: number
  readonly fetchedAt: string | null
  readonly source: P2pRateSource
  readonly stale: boolean
  readonly bankTransferEgpPerUsdtValue?: number | null
  readonly vodafoneEgpPerUsdtValue?: number | null
  readonly range?: P2pPriceRange | null
}

/** Quote/range/stat values are milli-EGP per 1 USDT. */
export type P2pQuote = {
  readonly egpPerUsdtValue: number
  readonly fetchedAt: string
  readonly bankTransferEgpPerUsdtValue?: number | null
  readonly vodafoneEgpPerUsdtValue?: number | null
  readonly range?: P2pPriceRange | null
  readonly currentEgpPerUsdtValue?: number | null
  readonly allEligibleStats?: P2pFetchStats | null
}

export type P2pQuoteOptions = { readonly outlierSigma?: number }

export interface P2pQuoteProvider {
  readQuote(options?: P2pQuoteOptions): Promise<P2pQuote>
}

export class P2pRateError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = "P2pRateError"
    this.status = status
  }
}