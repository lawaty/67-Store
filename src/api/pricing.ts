/**
 * Computes a product's quoted price, EGP amount, and coin cost.
 * Applies markup and derives coins from the USD price at the coin index value.
 */
import { toEgp, type Money } from "@/shared/money"
import type { Markup, MarkupLayer, PricingTrace, ProductPricing } from "@/ordering"
import { quote, quoteTraced } from "@/ordering"
import type { Product } from "@/catalogue"
import { coinsForUsdValue } from "@/treasury"

export type PricedProduct = {
  readonly price: Money
  readonly egp: Money
  readonly coins: number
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
  readonly egpRate: number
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
  const egp = toEgp(price, input.egpRate)
  const coins = coinsForUsdValue(price.value, input.coinValue)
  return { price, egp, coins, trace }
}