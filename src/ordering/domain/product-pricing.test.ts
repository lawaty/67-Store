import { describe, expect, it } from "vitest"
import {
  DEFAULT_MAX_EFFECTIVE_PERCENT,
  DEFAULT_PRODUCT_PRICING,
  PRODUCT_PRICING_LIMITS,
  applyProductFormula,
  parseProductPricing,
  productPricing,
  serializeProductPricing,
} from "./product-pricing"

describe("productPricing defaults", () => {
  it("returns defaults for no argument", () => {
    expect(productPricing()).toEqual(DEFAULT_PRODUCT_PRICING)
  })

  it("returns defaults for {}", () => {
    expect(productPricing({})).toEqual(DEFAULT_PRODUCT_PRICING)
  })

  it("returns defaults for null", () => {
    expect(productPricing(null)).toEqual(DEFAULT_PRODUCT_PRICING)
  })

  it("default values match spec", () => {
    expect(DEFAULT_PRODUCT_PRICING).toEqual({
      markupMultiplierPercent: 10000,
      markupAdjustmentPercent: 0,
      guardExempt: false,
    })
  })

  it("DEFAULT_MAX_EFFECTIVE_PERCENT is 10000", () => {
    expect(DEFAULT_MAX_EFFECTIVE_PERCENT).toBe(10000)
  })

  it("PRODUCT_PRICING_LIMITS are frozen with correct ranges", () => {
    expect(PRODUCT_PRICING_LIMITS.multiplierPercent).toEqual({ min: 5000, max: 20000 })
    expect(PRODUCT_PRICING_LIMITS.adjustmentPercent).toEqual({ min: -3000, max: 3000 })
    expect(Object.isFrozen(PRODUCT_PRICING_LIMITS)).toBe(true)
    expect(Object.isFrozen(PRODUCT_PRICING_LIMITS.multiplierPercent)).toBe(true)
    expect(Object.isFrozen(PRODUCT_PRICING_LIMITS.adjustmentPercent)).toBe(true)
  })
})

describe("productPricing validation", () => {
  it("rejects non-integer multiplier", () => {
    expect(() => productPricing({ markupMultiplierPercent: 10000.5 })).toThrow(RangeError)
    expect(() => productPricing({ markupMultiplierPercent: NaN })).toThrow(RangeError)
    expect(() => productPricing({ markupMultiplierPercent: Infinity })).toThrow(RangeError)
  })

  it("rejects out-of-range multiplier", () => {
    expect(() => productPricing({ markupMultiplierPercent: 4999 })).toThrow(RangeError)
    expect(() => productPricing({ markupMultiplierPercent: 20001 })).toThrow(RangeError)
  })

  it("accepts boundary multipliers", () => {
    expect(productPricing({ markupMultiplierPercent: 5000 }).markupMultiplierPercent).toBe(5000)
    expect(productPricing({ markupMultiplierPercent: 20000 }).markupMultiplierPercent).toBe(20000)
  })

  it("rejects non-integer adjustment", () => {
    expect(() => productPricing({ markupAdjustmentPercent: 1.2 })).toThrow(RangeError)
    expect(() => productPricing({ markupAdjustmentPercent: NaN })).toThrow(RangeError)
  })

  it("rejects out-of-range adjustment", () => {
    expect(() => productPricing({ markupAdjustmentPercent: -3001 })).toThrow(RangeError)
    expect(() => productPricing({ markupAdjustmentPercent: 3001 })).toThrow(RangeError)
  })

  it("accepts boundary adjustments", () => {
    expect(productPricing({ markupAdjustmentPercent: -3000 }).markupAdjustmentPercent).toBe(-3000)
    expect(productPricing({ markupAdjustmentPercent: 3000 }).markupAdjustmentPercent).toBe(3000)
  })


})

describe("productPricing guardExempt and immutability", () => {
  it("guardExempt can be true", () => {
    expect(productPricing({ guardExempt: true }).guardExempt).toBe(true)
  })

  it("guardExempt defaults to false", () => {
    expect(productPricing({}).guardExempt).toBe(false)
  })

  it("returned object is frozen", () => {
    expect(Object.isFrozen(productPricing())).toBe(true)
    expect(Object.isFrozen(productPricing({ markupMultiplierPercent: 12000 }))).toBe(true)
  })

  it("default object is frozen", () => {
    expect(Object.isFrozen(DEFAULT_PRODUCT_PRICING)).toBe(true)
  })
})

describe("parseProductPricing", () => {
  it("returns defaults for null, empty string, unparseable JSON, non-object JSON", () => {
    expect(parseProductPricing(null)).toEqual(DEFAULT_PRODUCT_PRICING)
    expect(parseProductPricing(undefined)).toEqual(DEFAULT_PRODUCT_PRICING)
    expect(parseProductPricing("")).toEqual(DEFAULT_PRODUCT_PRICING)
    expect(parseProductPricing("not json")).toEqual(DEFAULT_PRODUCT_PRICING)
    expect(parseProductPricing("[1,2]")).toEqual(DEFAULT_PRODUCT_PRICING)
    expect(parseProductPricing("123")).toEqual(DEFAULT_PRODUCT_PRICING)
    expect(parseProductPricing('"str"')).toEqual(DEFAULT_PRODUCT_PRICING)
  })

  it("returns defaults for out-of-range/invalid JSON values", () => {
    expect(parseProductPricing(JSON.stringify({ markupMultiplierPercent: 1 }))).toEqual(
      DEFAULT_PRODUCT_PRICING,
    )
    expect(parseProductPricing(JSON.stringify({ markupAdjustmentPercent: 9999 }))).toEqual(
      DEFAULT_PRODUCT_PRICING,
    )
  })

  it("valid object round-trips through serialize/parse", () => {
    const p = productPricing({
      markupMultiplierPercent: 12500,
      markupAdjustmentPercent: -200,
      guardExempt: false,
    })
    const parsed = parseProductPricing(serializeProductPricing(p))
    expect(parsed).toEqual(p)
    expect(Object.isFrozen(parsed)).toBe(true)
  })

  it("missing keys fall back to field defaults", () => {
    expect(parseProductPricing(JSON.stringify({ markupMultiplierPercent: 12000 }))).toEqual(
      productPricing({ markupMultiplierPercent: 12000 }),
    )
    expect(parseProductPricing(JSON.stringify({}))).toEqual(DEFAULT_PRODUCT_PRICING)
  })

  it("ignores unknown keys (including legacy fixedPriceValue)", () => {
    const raw = JSON.stringify({
      markupMultiplierPercent: 11000,
      markupAdjustmentPercent: 100,
      fixedPriceValue: 999,
      guardExempt: true,
      extra: "ignored",
      another: 42,
    })
    expect(parseProductPricing(raw)).toEqual(
      productPricing({
        markupMultiplierPercent: 11000,
        markupAdjustmentPercent: 100,
        guardExempt: true,
      }),
    )
  })
})

describe("serializeProductPricing", () => {
  it("contains exactly the pricing fields", () => {
    const json = serializeProductPricing(DEFAULT_PRODUCT_PRICING)
    expect(Object.keys(JSON.parse(json)).sort()).toEqual([
      "guardExempt",
      "markupAdjustmentPercent",
      "markupMultiplierPercent",
    ])
  })
})

describe("applyProductFormula", () => {
  it("identity at defaults: returns resolvedPercent unchanged", () => {
    expect(applyProductFormula(2000, DEFAULT_PRODUCT_PRICING, DEFAULT_MAX_EFFECTIVE_PERCENT)).toBe(2000)
    expect(applyProductFormula(0, DEFAULT_PRODUCT_PRICING, 10000)).toBe(0)
    expect(applyProductFormula(9999, DEFAULT_PRODUCT_PRICING, 10000)).toBe(9999)
  })

  it("multiplier 12500 on 2000 → 2500", () => {
    const p = productPricing({ markupMultiplierPercent: 12500 })
    expect(applyProductFormula(2000, p, 10000)).toBe(2500)
  })

  it("adjustment applied after multiplier", () => {
    const p = productPricing({ markupMultiplierPercent: 12000, markupAdjustmentPercent: -200 })
    // roundHalfUp(2000*12000,10000)=2400, adjusted=2200
    expect(applyProductFormula(2000, p, 10000)).toBe(2200)
  })

  it("rounds half up: 1001 * 15000 / 10000 = 1501.5 → 1502", () => {
    const p = productPricing({ markupMultiplierPercent: 15000 })
    expect(applyProductFormula(1001, p, 20000)).toBe(1502)
  })

  it("clamps to 0 when adjustment drives it negative", () => {
    const p = productPricing({ markupMultiplierPercent: 5000, markupAdjustmentPercent: -3000 })
    // roundHalfUp(100*5000,10000)=50, adjusted=-2950
    expect(applyProductFormula(100, p, 10000)).toBe(0)
  })

  it("clamps to maxEffectivePercent when the product exceeds the cap", () => {
    const p = productPricing({ markupMultiplierPercent: 20000, markupAdjustmentPercent: 3000 })
    expect(applyProductFormula(9000, p, 10000)).toBe(10000)
  })

  it("throws RangeError for negative resolvedPercent", () => {
    expect(() => applyProductFormula(-1, DEFAULT_PRODUCT_PRICING, 10000)).toThrow(RangeError)
  })

  it("throws RangeError for negative or non-integer maxEffectivePercent/resolvedPercent", () => {
    expect(() => applyProductFormula(1.5, DEFAULT_PRODUCT_PRICING, 10000)).toThrow(RangeError)
    expect(() => applyProductFormula(100, DEFAULT_PRODUCT_PRICING, -1)).toThrow(RangeError)
    expect(() => applyProductFormula(100, DEFAULT_PRODUCT_PRICING, 1.5)).toThrow(RangeError)
    expect(() => applyProductFormula(NaN, DEFAULT_PRODUCT_PRICING, 10000)).toThrow(RangeError)
  })
})
