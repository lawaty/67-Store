/**
 * Computes sell price by applying a basis-point markup to product cost.
 * The formula result is ceiled to the nearest cent and returned in milli (a multiple of 10).
 */
import { CurrencyCode, Money, money } from "../../shared/money"
import { markedPriceValue } from "@/shared/sell-price"

export type MarkupLayer = "override" | "vip" | "base"

export type Markup = { readonly percent: number }

export function markup(percent: number): Markup {
  if (!Number.isSafeInteger(percent) || percent < 0) {
    throw new RangeError()
  }
  return { percent }
}

export function sellPriceFromValue(costValue: number, currency: CurrencyCode, m: Markup): Money {
  if (!Number.isSafeInteger(costValue) || costValue < 0) {
    throw new RangeError()
  }
  return money(markedPriceValue(costValue, m.percent), currency)
}

export function sellPrice(cost: Money, m: Markup): Money {
  return sellPriceFromValue(cost.value, cost.currency, m)
}
