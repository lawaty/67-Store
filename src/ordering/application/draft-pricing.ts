import type { CurrencyCode } from "@/shared/money"
import { type PricingRules, linearPercent, resolvePricingFormula } from "@/ordering/domain/pricing-rules"
import { sellPriceAmounts } from "@/shared/sell-price"

export type DraftPricing = {
  readonly bandId: string | null
  readonly reservePercent: number
  readonly profitPercent: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly priceValue: number
}

export function resolveDraftPricing(input: {
  readonly rules: PricingRules
  readonly costValue: number
  readonly currency: CurrencyCode
  readonly levelKey: string
  readonly levelPercent: number
}): DraftPricing {
  const { bandId, reserve, margin } = resolvePricingFormula({
    rules: input.rules,
    costValue: input.costValue,
    levelKey: input.levelKey,
    levelPercent: input.levelPercent,
  })
  const reservePercent = linearPercent(reserve, input.costValue)
  const profitPercent = linearPercent(margin, input.costValue)
  const amounts = sellPriceAmounts({
    costValue: input.costValue,
    currency: input.currency,
    reservePercent,
    profitPercent,
  })
  return {
    bandId,
    reservePercent,
    profitPercent,
    reserveValue: amounts.reserveValue,
    profitValue: amounts.profitValue,
    priceValue: amounts.priceValue,
  }
}
