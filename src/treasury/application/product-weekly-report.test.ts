import { describe, expect, it } from "vitest"
import { rollUpWeeklyByProduct, type ProductDailyMargin } from "./product-weekly-report"

describe("rollUpWeeklyByProduct", () => {
  it("empty input → []", () => {
    expect(rollUpWeeklyByProduct([])).toEqual([])
  })

  it("one day", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", productName: "Product 1", day: "2026-12-02", marginUsdValue: 1500 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", productName: "Product 1", weekStart: "2026-11-30", marginUsdValue: 1500 },
    ])
  })

  it("two days in the same week summed", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", productName: "Product 1", day: "2026-12-01", marginUsdValue: 100 },
      { productId: "p1", productName: "Product 1", day: "2026-12-03", marginUsdValue: 250 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", productName: "Product 1", weekStart: "2026-11-30", marginUsdValue: 350 },
    ])
  })

  it("two weeks kept separate", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", productName: "Product 1", day: "2026-12-01", marginUsdValue: 100 },
      { productId: "p1", productName: "Product 1", day: "2026-12-08", marginUsdValue: 200 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", productName: "Product 1", weekStart: "2026-11-30", marginUsdValue: 100 },
      { productId: "p1", productName: "Product 1", weekStart: "2026-12-07", marginUsdValue: 200 },
    ])
  })

  it("Sunday vs Monday boundary", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", productName: "Product 1", day: "2026-12-06", marginUsdValue: 10 }, // Sunday -> week of Mon 2026-11-30
      { productId: "p1", productName: "Product 1", day: "2026-12-07", marginUsdValue: 20 }, // Monday -> week of Mon 2026-12-07
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", productName: "Product 1", weekStart: "2026-11-30", marginUsdValue: 10 },
      { productId: "p1", productName: "Product 1", weekStart: "2026-12-07", marginUsdValue: 20 },
    ])
  })

  it("year boundary (2026-12-31/2027-01-01)", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", productName: "Product 1", day: "2026-12-31", marginUsdValue: 5 },  // Thu, week of Mon 2026-12-28
      { productId: "p1", productName: "Product 1", day: "2027-01-01", marginUsdValue: 7 },  // Fri, same week (Mon 2026-12-28)
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", productName: "Product 1", weekStart: "2026-12-28", marginUsdValue: 12 },
    ])
  })

  it("two products interleaved", () => {
    const points: ProductDailyMargin[] = [
      { productId: "b", productName: "Product B", day: "2026-12-01", marginUsdValue: 1 },
      { productId: "a", productName: "Product A", day: "2026-12-01", marginUsdValue: 2 },
      { productId: "b", productName: "Product B", day: "2026-12-02", marginUsdValue: 3 },
      { productId: "a", productName: "Product A", day: "2026-12-08", marginUsdValue: 4 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "a", productName: "Product A", weekStart: "2026-11-30", marginUsdValue: 2 },
      { productId: "b", productName: "Product B", weekStart: "2026-11-30", marginUsdValue: 4 },
      { productId: "a", productName: "Product A", weekStart: "2026-12-07", marginUsdValue: 4 },
    ])
  })

  it("sort order by weekStart ascending then productId ascending", () => {
    const points: ProductDailyMargin[] = [
      { productId: "z", productName: "Z", day: "2026-12-08", marginUsdValue: 1 },
      { productId: "a", productName: "A", day: "2026-12-08", marginUsdValue: 1 },
      { productId: "m", productName: "M", day: "2026-12-01", marginUsdValue: 1 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "m", productName: "M", weekStart: "2026-11-30", marginUsdValue: 1 },
      { productId: "a", productName: "A", weekStart: "2026-12-07", marginUsdValue: 1 },
      { productId: "z", productName: "Z", weekStart: "2026-12-07", marginUsdValue: 1 },
    ])
  })

  it("keeps the product name per product across weeks", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", productName: "UC 60", day: "2026-12-01", marginUsdValue: 10 },
      { productId: "p1", productName: "UC 60", day: "2026-12-08", marginUsdValue: 20 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", productName: "UC 60", weekStart: "2026-11-30", marginUsdValue: 10 },
      { productId: "p1", productName: "UC 60", weekStart: "2026-12-07", marginUsdValue: 20 },
    ])
  })

  it("conflicting names for the same productId throw", () => {
    expect(() =>
      rollUpWeeklyByProduct([
        { productId: "p1", productName: "A", day: "2026-12-01", marginUsdValue: 1 },
        { productId: "p1", productName: "B", day: "2026-12-02", marginUsdValue: 1 },
      ])
    ).toThrowError(new RangeError("Conflicting productName for productId: p1"))
  })

  it("invalid day throws RangeError with the bad value", () => {
    expect(() =>
      rollUpWeeklyByProduct([{ productId: "p1", productName: "P", day: "not-a-date", marginUsdValue: 1 }])
    ).toThrowError(new RangeError("Invalid day: not-a-date"))

    expect(() =>
      rollUpWeeklyByProduct([{ productId: "p1", productName: "P", day: "2026-02-30", marginUsdValue: 1 }])
    ).toThrowError(new RangeError("Invalid day: 2026-02-30"))

    expect(() =>
      rollUpWeeklyByProduct([{ productId: "p1", productName: "P", day: "2026-1-1", marginUsdValue: 1 }])
    ).toThrowError(new RangeError("Invalid day: 2026-1-1"))
  })
})
