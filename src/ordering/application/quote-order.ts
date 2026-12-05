/**
 * Pure pricing/discount computation for an order quote.
 * No side effects: no promo redemption, no WAC, no persistence, no id/token generation.
 */
import { Product } from "@/catalogue"
import { type ProductPricing } from "../domain/product-pricing"
import { Markup, type MarkupLayer } from "../domain/pricing"
import { quote, quoteTraced, type PricingTrace } from "../domain/quote"
import { type PromoCode, discountFor } from "@/promos"
import { isCurrencyCode, money, type CurrencyCode } from "../../shared/money"
import type { ConfirmedSellPrice } from "./place-order"

export type DiscountOverride = {
  readonly value: number
  readonly promoCodeId: string
}

export type QuoteOrderInput = {
  product: Product
  markup: Markup
  promo: PromoCode | null
  discountOverride?: DiscountOverride
  pricing?: {
    readonly layer: MarkupLayer
    readonly formula: ProductPricing
    readonly guardPercent: number
    readonly maxEffectivePercent: number
  } | null
  confirmedSellPrice?: ConfirmedSellPrice | null
}

export type QuoteOrderResult = {
  finalPrice: ReturnType<typeof quote>
  discountValue: number | undefined
  promoCodeId: string | null
  pricingTrace: PricingTrace | null
  guardSurchargeValue: number | null
}

export function quoteOrder(input: QuoteOrderInput): QuoteOrderResult {
  const confirmed = input.confirmedSellPrice ?? null
  const confirmedCurrency: CurrencyCode =
    confirmed !== null && isCurrencyCode(confirmed.currency) ? confirmed.currency : input.product.cost.currency

  let price: ReturnType<typeof quote>
  let pricingTrace: PricingTrace | null = null
  let guardSurchargeValue: number | null = null

  const costValue = (input.product as { costValue?: number }).costValue

  if (input.pricing) {
    // The legacy path is always computed for the recommendation snapshot
    // (trace and guard surcharge); in confirmed mode it is not charged.
    const traced = quoteTraced({
      cost: input.product.cost,
      costValue,
      resolvedPercent: input.markup.percent,
      markupLayer: input.pricing.layer,
      formula: input.pricing.formula,
      guardPercent: input.pricing.guardPercent,
      maxEffectivePercent: input.pricing.maxEffectivePercent,
    })
    pricingTrace = traced.trace
    guardSurchargeValue = traced.trace.guardSurchargeValue
    price = confirmed !== null ? money(confirmed.priceValue, confirmedCurrency) : traced.price
  } else if (confirmed !== null) {
    price = money(confirmed.priceValue, confirmedCurrency)
  } else {
    price = quote(input.product.cost, input.markup, costValue)
  }

  if (input.discountOverride !== undefined) {
    if (input.promo !== null) {
      throw new RangeError("discountOverride cannot be combined with promo")
    }
    const { value, promoCodeId } = input.discountOverride
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError("discountOverride.value must be a non-negative safe integer")
    }
    if (value > price.value) {
      throw new RangeError("discountOverride.value must not exceed price")
    }
    return {
      finalPrice: money(price.value - value, price.currency),
      discountValue: value,
      promoCodeId,
      pricingTrace,
      guardSurchargeValue,
    }
  }

  let finalPrice = price
  let discountValue: number | undefined
  let promoCodeId: string | null = null

  if (input.promo !== null) {
    const discount = discountFor({ price, cost: input.product.cost, promo: input.promo })
    finalPrice = money(price.value - discount.value, price.currency)
    discountValue = discount.value
    promoCodeId = input.promo.id
  }

  return { finalPrice, discountValue, promoCodeId, pricingTrace, guardSurchargeValue }
}