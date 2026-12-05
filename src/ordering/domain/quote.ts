/**
 * Composes the customer quote from cost and markup, enforcing a floor so the
 * quoted price never drops below cost in the same currency regime.
 */
import { Money, money } from "../../shared/money"
import { PERCENT_SCALE } from "@/shared/percent"
import { clampInt, roundHalfUp } from "@/shared/rounding"
import { Markup, sellPriceFromValue, markup, type MarkupLayer } from "./pricing"
import { applyProductFormula, type ProductPricing } from "./product-pricing"

export function quote(cost: Money, m: Markup, costValue?: number): Money {
  const marked = sellPriceFromValue(costValue ?? cost.value, cost.currency, m)
  return marked.value < cost.value ? cost : marked
}

export type PricingTraceUnit = "percent" | "value" | "usd_milli"

export type PricingTraceStep = {
  readonly factor: string
  readonly source: string
  readonly value: number | null
  readonly unit: PricingTraceUnit
  readonly result: number
}

export type PricingTrace = {
  readonly v: 1
  readonly inputs: {
    readonly costValue: number
    readonly resolvedPercent: number
    readonly markupLayer: MarkupLayer
    readonly markupMultiplierPercent: number
    readonly markupAdjustmentPercent: number
    readonly guardPercent: number
    readonly maxEffectivePercent: number
  }
  readonly steps: readonly PricingTraceStep[]
  readonly effectivePercent: number
  readonly finalPriceValue: number
  readonly guardSurchargeValue: number
}

function isSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value)
}

export function quoteTraced(input: {
  readonly cost: Money
  readonly costValue?: number
  readonly resolvedPercent: number
  readonly markupLayer: MarkupLayer
  readonly formula: ProductPricing
  readonly guardPercent: number
  readonly maxEffectivePercent: number
}): { readonly price: Money; readonly trace: PricingTrace } {
  const { cost, costValue, resolvedPercent, markupLayer, formula, guardPercent, maxEffectivePercent } = input
  if (!isSafeInt(resolvedPercent) || resolvedPercent < 0) {
    throw new RangeError()
  }
  if (!isSafeInt(maxEffectivePercent) || maxEffectivePercent < 0) {
    throw new RangeError()
  }
  if (!isSafeInt(guardPercent)) {
    throw new RangeError()
  }
  if (costValue !== undefined) {
    if (!isSafeInt(costValue) || costValue <= 0) {
      throw new RangeError()
    }
  }

  const formulaPercent = applyProductFormula(resolvedPercent, formula, maxEffectivePercent)
  const guardAppliedPercent = formula.guardExempt ? 0 : guardPercent
  const effectivePercent = clampInt(formulaPercent + guardAppliedPercent, 0, maxEffectivePercent)
  const cm = costValue ?? cost.value
  const markedValue = sellPriceFromValue(cm, cost.currency, markup(effectivePercent)).value
  const finalPriceValue = Math.max(markedValue, cost.value)
  const price = money(finalPriceValue, cost.currency)

  let guardSurchargeValue = 0
  if (!formula.guardExempt) {
    const effectivePercentWithoutGuard = formulaPercent
    const markedWithoutGuard = sellPriceFromValue(cm, cost.currency, markup(effectivePercentWithoutGuard)).value
    const finalWithoutGuard = Math.max(markedWithoutGuard, cost.value)
    guardSurchargeValue = finalPriceValue - finalWithoutGuard
  }

  const steps: PricingTraceStep[] = []
  steps.push({ factor: "resolved_markup", source: markupLayer, value: resolvedPercent, unit: "percent", result: resolvedPercent })
  steps.push({
    factor: "markup_multiplier",
    source: "product",
    value: formula.markupMultiplierPercent,
    unit: "percent",
    result: roundHalfUp(resolvedPercent * formula.markupMultiplierPercent, PERCENT_SCALE),
  })
  steps.push({ factor: "markup_adjustment", source: "product", value: formula.markupAdjustmentPercent, unit: "percent", result: formulaPercent })
  steps.push({ factor: "guard", source: "market_vs_wac", value: guardAppliedPercent, unit: "percent", result: effectivePercent })
  steps.push({ factor: "sell_price", source: "ceil_to_cent", value: effectivePercent, unit: "percent", result: markedValue })
  steps.push({ factor: "cost_floor", source: "cost", value: cost.value, unit: "value", result: finalPriceValue })

  const trace: PricingTrace = {
    v: 1,
    inputs: {
      costValue: costValue ?? cost.value,
      resolvedPercent,
      markupLayer,
      markupMultiplierPercent: formula.markupMultiplierPercent,
      markupAdjustmentPercent: formula.markupAdjustmentPercent,
      guardPercent,
      maxEffectivePercent,
    },
    steps,
    effectivePercent,
    finalPriceValue,
    guardSurchargeValue,
  }

  return { price, trace }
}
