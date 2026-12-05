import { describe, expect, it } from "vitest"
import { markedPriceValue, percentFromAmount, sellPriceAmounts } from "./sell-price"

describe("sellPriceAmounts", () => {
  it("derives amounts for cost 100, reserve 5%, profit 20%", () => {
    expect(
      sellPriceAmounts({
        costValue: 100,
        currency: "USD",
        reservePercent: 500,
        profitPercent: 2000,
      }),
    ).toEqual({ costValue: 100, reserveValue: 10, profitValue: 20, priceValue: 130 })
  })

  it("derives amounts for cost 370, reserve 5%, profit 20%", () => {
    expect(
      sellPriceAmounts({
        costValue: 370,
        currency: "USD",
        reservePercent: 500,
        profitPercent: 2000,
      }),
    ).toEqual({ costValue: 370, reserveValue: 20, profitValue: 80, priceValue: 470 })
  })

  it("keeps a negative reserve signed", () => {
    const result = sellPriceAmounts({
      costValue: 1000,
      currency: "USD",
      reservePercent: -300,
      profitPercent: 1000,
    })
    expect(result.reserveValue).toBe(-30)
    expect(result.priceValue).toBe(result.costValue + result.reserveValue + result.profitValue)
  })

  it("rejects a reserve below -100%", () => {
    expect(() =>
      sellPriceAmounts({
        costValue: 1000,
        currency: "USD",
        reservePercent: -10_001,
        profitPercent: 1000,
      }),
    ).toThrow(RangeError)
  })

  it("allows exactly -100% reserve and clamps to keep cost + reserve at zero", () => {
    expect(
      sellPriceAmounts({
        costValue: 1000,
        currency: "USD",
        reservePercent: -10_000,
        profitPercent: 0,
      }),
    ).toEqual({ costValue: 1000, reserveValue: -1000, profitValue: 0, priceValue: 0 })
  })

  it("rejects a negative profit percent", () => {
    expect(() =>
      sellPriceAmounts({
        costValue: 1000,
        currency: "USD",
        reservePercent: 0,
        profitPercent: -1,
      }),
    ).toThrow(RangeError)
  })
})

describe("markedPriceValue", () => {
  it("ceils marked price to the currency's cent granularity", () => {
    expect(markedPriceValue(370, 2000)).toBe(450)
  })

  it("rejects a negative percent", () => {
    expect(() => markedPriceValue(370, -1)).toThrow(RangeError)
  })
})

describe("percentFromAmount", () => {
  it("returns percent for cost 1000 / amount 50", () => {
    expect(percentFromAmount(50, 1000)).toBe(500)
  })

  it("rounds half-up for cost 370 / amount 20", () => {
    expect(percentFromAmount(20, 370)).toBe(541)
  })

  it("keeps a negative amount signed for cost 1000 / amount -30", () => {
    expect(percentFromAmount(-30, 1000)).toBe(-300)
  })

  it("returns 0 when cost is 0", () => {
    expect(percentFromAmount(50, 0)).toBe(0)
  })

  it("throws RangeError for a float amount", () => {
    expect(() => percentFromAmount(1.5, 1000)).toThrow(RangeError)
  })
})
