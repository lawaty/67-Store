import { describe, expect, it } from "vitest"
import * as fc from "fast-check"
import { money } from "../../shared/money"
import { markup, sellPrice, sellPriceFromValue } from "./pricing"

describe("markup", () => {
  it("markup(2000).percent is 2000", () => {
    expect(markup(2000).percent).toBe(2000)
  })

  it("markup throws RangeError for -1, 1.5, and NaN", () => {
    expect(() => markup(-1)).toThrow(RangeError)
    expect(() => markup(1.5)).toThrow(RangeError)
    expect(() => markup(NaN)).toThrow(RangeError)
  })
})

describe("sellPrice", () => {
  it("sellPrice(money(10000, 'USD'), markup(2000)) equals money(12000, 'USD')", () => {
    expect(sellPrice(money(10000, "USD"), markup(2000))).toEqual(money(12000, "USD"))
  })

  it("sellPrice with markup(0) returns the cost unchanged", () => {
    expect(sellPrice(money(5000, "USD"), markup(0))).toEqual(money(5000, "USD"))
  })

  it("rounding is ceil", () => {
    expect(sellPrice(money(1, "USD"), markup(2500))).toEqual(money(10, "USD"))
    expect(sellPrice(money(3, "USD"), markup(1000))).toEqual(money(10, "USD"))
    expect(sellPrice(money(100, "USD"), markup(1))).toEqual(money(110, "USD"))
    expect(sellPrice(money(1, "USD"), markup(5000))).toEqual(money(10, "USD"))
  })

  it("sellPrice preserves the currency, checked with EGP", () => {
    expect(sellPrice(money(10000, "EGP"), markup(2000))).toEqual(money(12000, "EGP"))
  })

  it("property: sellPrice never returns less than the cost for a non-negative markup", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000000 }), fc.integer({ min: 0, max: 100000 }), fc.constantFrom("USD" as const, "EGP" as const), (value, bp, currency) => {
        const cost = money(value, currency)
        const result = sellPrice(cost, markup(bp))
        return result.value >= cost.value && result.currency === cost.currency
      })
    )
  })

  it("property: for any non-negative integer percent up to 200, sellPrice(cost, markup(percent * 100)) is at least cost", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1000000 }), fc.integer({ min: 0, max: 200 }), fc.constantFrom("USD" as const, "EGP" as const), (value, percent, currency) => {
        const cost = money(value, currency)
        const result = sellPrice(cost, markup(percent * 100))
        return result.value >= cost.value
      })
    )
  })
})

describe("sellPriceFromValue", () => {
  it("ceil cases from milli cost", () => {
    expect(sellPriceFromValue(2203, "USD", markup(0))).toEqual(money(2210, "USD"))
    expect(sellPriceFromValue(2200, "USD", markup(0))).toEqual(money(2200, "USD"))
    expect(sellPriceFromValue(2203, "USD", markup(1000))).toEqual(money(2430, "USD"))
  })

  it("invalid milli throws", () => {
    expect(() => sellPriceFromValue(-1, "USD", markup(0))).toThrow(RangeError)
    expect(() => sellPriceFromValue(1.5, "USD", markup(0))).toThrow(RangeError)
    expect(() => sellPriceFromValue(NaN, "USD", markup(0))).toThrow(RangeError)
  })
})
