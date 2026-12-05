import { PERCENT_SCALE } from "@/shared/percent"
import { clampInt, roundHalfUp } from "@/shared/rounding"

export type ProductPricing = {
  readonly markupMultiplierPercent: number
  readonly markupAdjustmentPercent: number
  readonly guardExempt: boolean
}

export const PRODUCT_PRICING_LIMITS = Object.freeze({
  multiplierPercent: Object.freeze({ min: 5000, max: 20000 }),
  adjustmentPercent: Object.freeze({ min: -3000, max: 3000 }),
})

export const DEFAULT_MAX_EFFECTIVE_PERCENT = PERCENT_SCALE

export const DEFAULT_PRODUCT_PRICING: ProductPricing = Object.freeze({
  markupMultiplierPercent: PERCENT_SCALE,
  markupAdjustmentPercent: 0,
  guardExempt: false,
})

export type ProductPricingInput = {
  readonly markupMultiplierPercent?: number
  readonly markupAdjustmentPercent?: number
  readonly guardExempt?: boolean
}

function isSafeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value)
}

export function productPricing(input?: ProductPricingInput | null): ProductPricing {
  const src = input ?? {}

  const markupMultiplierPercent = src.markupMultiplierPercent ?? DEFAULT_PRODUCT_PRICING.markupMultiplierPercent
  if (!isSafeInt(markupMultiplierPercent)) {
    throw new RangeError()
  }
  if (
    markupMultiplierPercent < PRODUCT_PRICING_LIMITS.multiplierPercent.min ||
    markupMultiplierPercent > PRODUCT_PRICING_LIMITS.multiplierPercent.max
  ) {
    throw new RangeError()
  }

  const markupAdjustmentPercent = src.markupAdjustmentPercent ?? DEFAULT_PRODUCT_PRICING.markupAdjustmentPercent
  if (!isSafeInt(markupAdjustmentPercent)) {
    throw new RangeError()
  }
  if (
    markupAdjustmentPercent < PRODUCT_PRICING_LIMITS.adjustmentPercent.min ||
    markupAdjustmentPercent > PRODUCT_PRICING_LIMITS.adjustmentPercent.max
  ) {
    throw new RangeError()
  }

  const guardExempt = src.guardExempt ?? DEFAULT_PRODUCT_PRICING.guardExempt

  return Object.freeze({
    markupMultiplierPercent,
    markupAdjustmentPercent,
    guardExempt,
  })
}

export function applyProductFormula(
  resolvedPercent: number,
  pricing: ProductPricing,
  maxEffectivePercent: number,
): number {
  if (!isSafeInt(resolvedPercent) || resolvedPercent < 0) {
    throw new RangeError()
  }
  if (!isSafeInt(maxEffectivePercent) || maxEffectivePercent < 0) {
    throw new RangeError()
  }
  const multiplied = roundHalfUp(resolvedPercent * pricing.markupMultiplierPercent, PERCENT_SCALE)
  const adjusted = multiplied + pricing.markupAdjustmentPercent
  return clampInt(adjusted, 0, maxEffectivePercent)
}

export function parseProductPricing(raw: string | null | undefined): ProductPricing {
  if (raw == null || raw === "") {
    return DEFAULT_PRODUCT_PRICING
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return DEFAULT_PRODUCT_PRICING
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return DEFAULT_PRODUCT_PRICING
  }
  const obj = parsed as Record<string, unknown>
  const input: ProductPricingInput = {
    markupMultiplierPercent: obj.markupMultiplierPercent as number | undefined,
    markupAdjustmentPercent: obj.markupAdjustmentPercent as number | undefined,
    guardExempt: obj.guardExempt as boolean | undefined,
  }
  try {
    return productPricing(input)
  } catch {
    return DEFAULT_PRODUCT_PRICING
  }
}

export function serializeProductPricing(pricing: ProductPricing): string {
  return JSON.stringify({
    markupMultiplierPercent: pricing.markupMultiplierPercent,
    markupAdjustmentPercent: pricing.markupAdjustmentPercent,
    guardExempt: pricing.guardExempt,
  })
}
