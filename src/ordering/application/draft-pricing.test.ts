import { describe, expect, it } from "vitest"
import { resolveDraftPricing } from "./draft-pricing"
import { pricingRules } from "../domain/pricing-rules"

describe("resolveDraftPricing", () => {
  it("uses default rule only and computes draft amounts", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 100_000,
      currency: "USD",
      levelKey: "basic",
      levelPercent: 2000,
    })

    expect(result).toEqual({
      bandId: null,
      reservePercent: 500,
      profitPercent: 2000,
      reserveValue: 5_000,
      profitValue: 20_000,
      priceValue: 125_000,
    })
  })

  it("uses a matching band override and per-level margin", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [
        {
          id: "band-1",
          name: "Mid",
          minCostValue: 50_000,
          maxCostValue: 200_000,
          reserve: { basePercent: 700, slopePerUnit: 0 },
          levelMargins: {
            vip: { basePercent: 1500, slopePerUnit: 0 },
          },
        },
      ],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 100_000,
      currency: "USD",
      levelKey: "vip",
      levelPercent: 2000,
    })

    expect(result.bandId).toBe("band-1")
    expect(result.reservePercent).toBe(700)
    expect(result.profitPercent).toBe(1500)
    expect(result.reserveValue).toBe(7_000)
    expect(result.profitValue).toBe(15_000)
    expect(result.priceValue).toBe(122_000)
  })

  it("applies linear slope to both reserve and margin", () => {
    // reserve: 500 + roundHalfUp(10 * 50_000, 1000) = 500 + 500 = 1000
    // margin: 2000 + roundHalfUp(20 * 50_000, 1000) = 2000 + 1000 = 3000
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 10 },
        levelMargins: {
          basic: { basePercent: 2000, slopePerUnit: 20 },
        },
      },
      bands: [],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 50_000,
      currency: "USD",
      levelKey: "basic",
      levelPercent: 9999,
    })

    expect(result.bandId).toBeNull()
    expect(result.reservePercent).toBe(1000)
    expect(result.profitPercent).toBe(3000)
  })

  it("falls back to constant levelPercent when per-level margin is missing in band and default", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [
        {
          id: "band-1",
          name: "Mid",
          minCostValue: 0,
          maxCostValue: null,
          reserve: { basePercent: 800, slopePerUnit: 0 },
          levelMargins: {},
        },
      ],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 100_000,
      currency: "USD",
      levelKey: "missing",
      levelPercent: 2500,
    })

    expect(result.bandId).toBe("band-1")
    expect(result.reservePercent).toBe(800)
    expect(result.profitPercent).toBe(2500)
    expect(result.profitValue).toBe(25_000)
  })

  it("levelPercent 0 yields profitPercent 0 and price = cost + reserve", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 100_000,
      currency: "USD",
      levelKey: "basic",
      levelPercent: 0,
    })

    expect(result.profitPercent).toBe(0)
    expect(result.profitValue).toBe(0)
    expect(result.priceValue).toBe(100_000 + result.reserveValue)
  })

  it("cost 0 does not throw and yields reserve/profit 0, price 0", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 0,
      currency: "USD",
      levelKey: "basic",
      levelPercent: 2000,
    })

    expect(result).toEqual({
      bandId: null,
      reservePercent: 500,
      profitPercent: 2000,
      reserveValue: 0,
      profitValue: 0,
      priceValue: 0,
    })
  })

  it("clamps negative slope to a non-negative percent", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: -10_000 },
        levelMargins: {
          basic: { basePercent: 2000, slopePerUnit: -10_000 },
        },
      },
      bands: [],
    })

    const result = resolveDraftPricing({
      rules,
      costValue: 100_000,
      currency: "USD",
      levelKey: "basic",
      levelPercent: 0,
    })

    expect(result.reservePercent).toBe(0)
    expect(result.profitPercent).toBe(0)
    expect(result.reserveValue).toBe(0)
    expect(result.profitValue).toBe(0)
    expect(result.priceValue).toBe(100_000)
  })

  it("throws RangeError for invalid inputs", () => {
    const rules = pricingRules({
      version: 1,
      default: {
        reserve: { basePercent: 500, slopePerUnit: 0 },
        levelMargins: {},
      },
      bands: [],
    })

    expect(() =>
      resolveDraftPricing({
        rules,
        costValue: -1,
        currency: "USD",
        levelKey: "basic",
        levelPercent: 2000,
      }),
    ).toThrow(RangeError)

    expect(() =>
      resolveDraftPricing({
        rules,
        costValue: 1.5,
        currency: "USD",
        levelKey: "basic",
        levelPercent: 2000,
      }),
    ).toThrow(RangeError)

    expect(() =>
      resolveDraftPricing({
        rules,
        costValue: 100_000,
        currency: "USD",
        levelKey: "basic",
        levelPercent: -1,
      }),
    ).toThrow(RangeError)

    expect(() =>
      resolveDraftPricing({
        rules,
        costValue: 100_000,
        currency: "USD",
        levelKey: "basic",
        levelPercent: 1.5,
      }),
    ).toThrow(RangeError)
  })
})
