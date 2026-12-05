import { describe, expect, it } from "vitest"
import { partitionShares, productSellPrice, recommendedSellPrice } from "./sell-price"

describe("productSellPrice", () => {
  it("valid round-trip", () => {
    const p = productSellPrice({
      productId: "p1",
      levelKey: "gold",
      reservePercent: 500,
      profitPercent: 2000,
      currency: "EGP",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    })
    expect(p).toEqual({
      productId: "p1",
      levelKey: "gold",
      reservePercent: 500,
      profitPercent: 2000,
      currency: "EGP",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    })
    expect(Object.isFrozen(p)).toBe(true)
  })

  it("accepts a signed reserve percent (-300) and exactly -10_000", () => {
    const negative = productSellPrice({
      productId: "p1",
      levelKey: "gold",
      reservePercent: -300,
      profitPercent: 2000,
      currency: "EGP",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    })
    expect(negative.reservePercent).toBe(-300)

    const floor = productSellPrice({
      productId: "p1",
      levelKey: "gold",
      reservePercent: -10_000,
      profitPercent: 0,
      currency: "EGP",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    })
    expect(floor.reservePercent).toBe(-10_000)
  })

  it("rejects a reserve percent below -10_000, a negative profit percent, and float percentages", () => {
    const base = {
      productId: "p1",
      levelKey: "gold",
      reservePercent: 500,
      profitPercent: 2000,
      currency: "EGP",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    }
    expect(() => productSellPrice({ ...base, reservePercent: -10_001 })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, profitPercent: -1 })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, reservePercent: 5.5 })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, profitPercent: 20.2 })).toThrow(RangeError)
  })

  it("rejects blank or non-string levelKey/currency/productId", () => {
    const base = {
      productId: "p1",
      levelKey: "gold",
      reservePercent: 500,
      profitPercent: 2000,
      currency: "EGP",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    }
    expect(() => productSellPrice({ ...base, levelKey: "" })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, levelKey: "   " })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, currency: "" })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, currency: "   " })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, productId: "" })).toThrow(RangeError)
    expect(() => productSellPrice({ ...base, productId: "   " })).toThrow(RangeError)
  })
})

describe("partitionShares", () => {
  it("recomputes from price with fixed cost and reserve, profit derived", () => {
    expect(partitionShares(200, 100, 40)).toEqual({
      costValue: 100,
      reserveValue: 40,
      profitValue: 60,
    })
  })

  it("allows zero profit when price equals cost+reserve", () => {
    expect(partitionShares(140, 100, 40)).toEqual({
      costValue: 100,
      reserveValue: 40,
      profitValue: 0,
    })
  })

  it("rejects when cost+reserve exceeds price", () => {
    expect(() => partitionShares(139, 100, 40)).toThrow(RangeError)
  })

  it("rejects negative or float inputs", () => {
    expect(() => partitionShares(-1, 0, 0)).toThrow(RangeError)
    expect(() => partitionShares(100, -1, 0)).toThrow(RangeError)
    expect(() => partitionShares(100, 0, -1)).toThrow(RangeError)
    expect(() => partitionShares(100.5, 0, 0)).toThrow(RangeError)
  })
})

describe("recommendedSellPrice", () => {
  it("returns sum of cost, reserve, profit", () => {
    expect(recommendedSellPrice(100, 20, 30)).toBe(150)
  })

  it("rejects negative or float inputs", () => {
    expect(() => recommendedSellPrice(-1, 0, 0)).toThrow(RangeError)
    expect(() => recommendedSellPrice(0, -1, 0)).toThrow(RangeError)
    expect(() => recommendedSellPrice(0, 0, -1)).toThrow(RangeError)
    expect(() => recommendedSellPrice(1.5, 0, 0)).toThrow(RangeError)
  })
})
