/**
 * Single home for the recommended price split: fixed cost, signed guard
 * reserve, and per-level markup. Values are milli and rounded to the currency's
 * display granularity (a whole ISO unit of presentation, i.e. a cent for USD).
 */
import { type CurrencyCode } from "@/shared/money"
import { sellPriceAmounts } from "@/shared/sell-price"
import { applyProductFormula, type ProductPricing } from "./product-pricing"

export type RecommendedSplit = {
  readonly costValue: number
  readonly reserveValue: number
  readonly markupValue: number
  readonly priceValue: number
  readonly reservePercent: number
  readonly profitPercent: number
}

export function recommendedSplit(input: {
  readonly costValue: number
  readonly currency: CurrencyCode
  readonly resolvedPercent: number
  readonly formula: ProductPricing
  readonly guardPercent: number
  readonly maxEffectivePercent: number
}): RecommendedSplit {
  if (!Number.isSafeInteger(input.costValue) || input.costValue < 0) {
    throw new RangeError()
  }
  const markupPercent = applyProductFormula(input.resolvedPercent, input.formula, input.maxEffectivePercent)
  const guardPercent = input.formula.guardExempt ? 0 : input.guardPercent
  const amounts = sellPriceAmounts({
    costValue: input.costValue,
    currency: input.currency,
    reservePercent: guardPercent,
    profitPercent: markupPercent,
  })

  return Object.freeze({
    costValue: amounts.costValue,
    reserveValue: amounts.reserveValue,
    markupValue: amounts.profitValue,
    priceValue: amounts.priceValue,
    reservePercent: guardPercent,
    profitPercent: markupPercent,
  })
}
