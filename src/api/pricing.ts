/**
 * Computes a product's quoted price, EGP amount, and coin cost.
 * Applies markup and derives coins from the USD price at the coin index value.
 */
import { MILLI_PER_UNIT, milliFromIsoMinor, toEgp, toWholeEgpCeil, type Money } from "@/shared/money"
import type { Markup, MarkupLayer, PricingTrace, ProductPricing } from "@/ordering"
import { quote, quoteTraced } from "@/ordering"
import type { Product } from "@/catalogue"
import { coinsForUsdValue } from "@/treasury"

export type PricedProduct = {
  readonly price: Money
  readonly egp: Money
  readonly coins: number
}

/**
 * Converts a USD price to whole-EGP using the treasury's WAC EGP value.
 * Returns null when the WAC value is not a positive safe integer, which lets
 * the storefront gate products exactly as it did when it read a rate.
 */
export function wacEgpPrice(price: Money, wacEgpValue: number): Money | null {
  if (!Number.isSafeInteger(wacEgpValue) || wacEgpValue <= 0) return null
  const rate = milliFromIsoMinor(wacEgpValue, "EGP") / MILLI_PER_UNIT
  return toWholeEgpCeil(price, rate)
}

export function priceProduct(
  cost: Money,
  markup: Markup,
  egpRate: number,
  coinValue: number,
  costValue?: number,
): PricedProduct {
  const price = quote(cost, markup, costValue)
  const egp = toEgp(price, egpRate)
  const coins = coinsForUsdValue(price.value, coinValue)
  return { price, egp, coins }
}

export function priceWithPricing(input: {
  readonly product: Product
  readonly resolvedPercent: number
  readonly markupLayer: MarkupLayer
  readonly formula: ProductPricing
  readonly guardPercent: number
  readonly maxEffectivePercent: number
  readonly wacEgpValue: number
  readonly coinValue: number
}): { readonly price: Money; readonly egp: Money; readonly coins: number; readonly trace: PricingTrace } {
  const { price, trace } = quoteTraced({
    cost: input.product.cost,
    costValue: input.product.costValue,
    resolvedPercent: input.resolvedPercent,
    markupLayer: input.markupLayer,
    formula: input.formula,
    guardPercent: input.guardPercent,
    maxEffectivePercent: input.maxEffectivePercent,
  })
  const egp = wacEgpPrice(price, input.wacEgpValue)
  if (egp === null) {
    throw new Error("WAC unavailable: cannot compute product EGP price")
  }
  const coins = coinsForUsdValue(price.value, input.coinValue)
  return { price, egp, coins, trace }
}