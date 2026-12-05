/**
 * Price partition arithmetic in milli units. The reserve share is signed: a
 * negative reserve draws the market-risk reserve down when the market rate
 * falls below the weighted-average cost, so the cost basis and the price drop
 * with it while cost + reserve never goes below zero. Amounts are derived from
 * cost and stored percentages.
 */
import { roundMilliToIsoMinor, type CurrencyCode } from "@/shared/money"
import { PERCENT_SCALE } from "@/shared/percent"
import { roundHalfUp } from "@/shared/rounding"

function isSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value)
}

export function recommendedSellPrice(
  costValue: number,
  reserveValue: number,
  profitValue: number,
): number {
  for (const amount of [costValue, reserveValue, profitValue] as const) {
    if (!isSafeInt(amount)) {
      throw new RangeError()
    }
  }
  if (costValue < 0 || profitValue < 0 || costValue + reserveValue < 0) {
    throw new RangeError()
  }
  return costValue + reserveValue + profitValue
}

export function partitionShares(
  priceValue: number,
  costValue: number,
  reserveValue: number,
): { costValue: number; reserveValue: number; profitValue: number } {
  for (const amount of [priceValue, costValue, reserveValue] as const) {
    if (!isSafeInt(amount)) {
      throw new RangeError()
    }
  }
  if (priceValue < 0 || costValue < 0 || costValue + reserveValue < 0) {
    throw new RangeError()
  }
  if (costValue + reserveValue > priceValue) {
    throw new RangeError()
  }
  const profitValue = priceValue - costValue - reserveValue
  return { costValue, reserveValue, profitValue }
}

/** Marked-up price in milli, ceiled to the currency's cent granularity. */
export function markedPriceValue(costValue: number, percent: number): number {
  if (!isSafeInt(costValue) || !isSafeInt(percent) || costValue < 0 || percent < 0) {
    throw new RangeError()
  }
  const numerator = costValue * (PERCENT_SCALE + percent)
  if (!Number.isSafeInteger(numerator)) {
    throw new RangeError()
  }
  const denominator = PERCENT_SCALE * 10
  const cents = Math.floor((numerator + denominator - 1) / denominator)
  return cents * 10
}

/** Percentage (on PERCENT_SCALE) implied by an amount relative to cost. */
export function percentFromAmount(amountValue: number, costValue: number): number {
  if (!isSafeInt(amountValue) || !isSafeInt(costValue) || costValue < 0) {
    throw new RangeError()
  }
  if (costValue === 0) return 0
  return roundHalfUp(amountValue * PERCENT_SCALE, costValue)
}

export type SellPriceAmounts = {
  readonly costValue: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly priceValue: number
}

export function sellPriceAmounts(input: {
  readonly costValue: number
  readonly currency: CurrencyCode
  readonly reservePercent: number
  readonly profitPercent: number
}): SellPriceAmounts {
  if (!isSafeInt(input.costValue) || input.costValue < 0) {
    throw new RangeError()
  }
  if (!isSafeInt(input.profitPercent) || input.profitPercent < 0) {
    throw new RangeError()
  }
  if (!isSafeInt(input.reservePercent) || input.reservePercent < -PERCENT_SCALE) {
    throw new RangeError()
  }
  const marked = markedPriceValue(input.costValue, input.profitPercent)
  const profitValue = Math.max(0, marked - input.costValue)
  const rounded = roundMilliToIsoMinor(roundHalfUp(input.costValue * input.reservePercent, PERCENT_SCALE), input.currency) * 10
  let reserveValue = rounded === 0 ? 0 : rounded
  if (input.costValue + reserveValue < 0) {
    reserveValue = -input.costValue
  }
  return {
    costValue: input.costValue,
    reserveValue,
    profitValue,
    priceValue: input.costValue + reserveValue + profitValue,
  }
}
