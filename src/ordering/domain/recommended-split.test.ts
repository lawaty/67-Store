import { describe, expect, it } from "vitest"
import { recommendedSplit } from "./recommended-split"
import { productPricing } from "./product-pricing"

const formula = productPricing()

function split(input: Partial<Parameters<typeof recommendedSplit>[0]> = {}) {
  return recommendedSplit({
    costValue: 1000,
    currency: "USD",
    resolvedPercent: 2000,
    formula,
    guardPercent: 0,
    maxEffectivePercent: 10000,
    ...input,
  })
}

describe("recommendedSplit", () => {
  it("splits cost, markup and price for a positive markup", () => {
    const result = split()
    // identity formula, guardExempt false: reservePercent=guardPercent (0), profitPercent=resolvedPercent (2000)
    expect(result).toEqual({ costValue: 1000, reserveValue: 0, markupValue: 200, priceValue: 1200, reservePercent: 0, profitPercent: 2000 })
  })

  it("keeps a positive guard as a reserve on top of cost", () => {
    const result = split({ guardPercent: 300 })
    // guard used as-is (300), identity formula: profitPercent=resolvedPercent (2000)
    expect(result).toEqual({ costValue: 1000, reserveValue: 30, markupValue: 200, priceValue: 1230, reservePercent: 300, profitPercent: 2000 })
  })

  it("keeps a negative guard signed and subtracts it from the cost basis", () => {
    const result = split({ guardPercent: -300 })
    // guard used as-is (-300), identity formula: profitPercent=resolvedPercent (2000)
    expect(result).toEqual({ costValue: 1000, reserveValue: -30, markupValue: 200, priceValue: 1170, reservePercent: -300, profitPercent: 2000 })
  })

  it("never lets the reserve drive the cost basis below zero", () => {
    const result = split({ guardPercent: -10_000 })
    // guard -100% clamps reserveValue to -cost; reservePercent remains the guard used (-10000)
    expect(result).toEqual({ costValue: 1000, reserveValue: -1000, markupValue: 200, priceValue: 200, reservePercent: -10_000, profitPercent: 2000 })
  })

  it("drops the guard when the product is guard-exempt", () => {
    const result = split({ guardPercent: 300, formula: productPricing({ guardExempt: true }) })
    // guardExempt => reservePercent 0 regardless of guardPercent input; identity formula profit 2000
    expect(result).toEqual({ costValue: 1000, reserveValue: 0, markupValue: 200, priceValue: 1200, reservePercent: 0, profitPercent: 2000 })
  })

  it("caps the markup at the maximum effective percent", () => {
    const result = split({ resolvedPercent: 5000, maxEffectivePercent: 3000 })
    // identity formula caps profitPercent at maxEffectivePercent: 3000
    expect(result).toEqual({ costValue: 1000, reserveValue: 0, markupValue: 300, priceValue: 1300, reservePercent: 0, profitPercent: 3000 })
  })

  it("rounds every partition to whole cents", () => {
    const result = split({ costValue: 1230, resolvedPercent: 1370, guardPercent: 137 })
    // identity formula: reservePercent 137, profitPercent 1370; values rounded to whole cents
    expect(result).toEqual({ costValue: 1230, reserveValue: 20, markupValue: 170, priceValue: 1420, reservePercent: 137, profitPercent: 1370 })
  })
})
