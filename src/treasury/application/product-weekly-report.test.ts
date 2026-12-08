import { describe, expect, it } from "vitest"
import { rollUpWeeklyByProduct, type ProductDailyMargin } from "./product-weekly-report"

describe("rollUpWeeklyByProduct", () => {
  it("empty input → []", () => {
    expect(rollUpWeeklyByProduct([])).toEqual([])
  })

  it("one day", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", day: "2026-12-02", marginUsdValue: 1500 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", weekStart: "2026-11-30", marginUsdValue: 1500 },
    ])
  })

  it("two days in the same week summed", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", day: "2026-12-01", marginUsdValue: 100 },
      { productId: "p1", day: "2026-12-03", marginUsdValue: 250 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", weekStart: "2026-11-30", marginUsdValue: 350 },
    ])
  })

  it("two weeks kept separate", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", day: "2026-12-01", marginUsdValue: 100 },
      { productId: "p1", day: "2026-12-08", marginUsdValue: 200 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", weekStart: "2026-11-30", marginUsdValue: 100 },
      { productId: "p1", weekStart: "2026-12-07", marginUsdValue: 200 },
    ])
  })

  it("Sunday vs Monday boundary", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", day: "2026-12-06", marginUsdValue: 10 }, // Sunday -> week of Mon 2026-11-30
      { productId: "p1", day: "2026-12-07", marginUsdValue: 20 }, // Monday -> week of Mon 2026-12-07
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", weekStart: "2026-11-30", marginUsdValue: 10 },
      { productId: "p1", weekStart: "2026-12-07", marginUsdValue: 20 },
    ])
  })

  it("year boundary (2026-12-31/2027-01-01)", () => {
    const points: ProductDailyMargin[] = [
      { productId: "p1", day: "2026-12-31", marginUsdValue: 5 },  // Thu, week of Mon 2026-12-28
      { productId: "p1", day: "2027-01-01", marginUsdValue: 7 },  // Fri, same week (Mon 2026-12-28)
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "p1", weekStart: "2026-12-28", marginUsdValue: 12 },
    ])
  })

  it("two products interleaved", () => {
    const points: ProductDailyMargin[] = [
      { productId: "b", day: "2026-12-01", marginUsdValue: 1 },
      { productId: "a", day: "2026-12-01", marginUsdValue: 2 },
      { productId: "b", day: "2026-12-02", marginUsdValue: 3 },
      { productId: "a", day: "2026-12-08", marginUsdValue: 4 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "a", weekStart: "2026-11-30", marginUsdValue: 2 },
      { productId: "b", weekStart: "2026-11-30", marginUsdValue: 4 },
      { productId: "a", weekStart: "2026-12-07", marginUsdValue: 4 },
    ])
  })

  it("sort order by weekStart ascending then productId ascending", () => {
    const points: ProductDailyMargin[] = [
      { productId: "z", day: "2026-12-08", marginUsdValue: 1 },
      { productId: "a", day: "2026-12-08", marginUsdValue: 1 },
      { productId: "m", day: "2026-12-01", marginUsdValue: 1 },
    ]
    expect(rollUpWeeklyByProduct(points)).toEqual([
      { productId: "m", weekStart: "2026-11-30", marginUsdValue: 1 },
      { productId: "a", weekStart: "2026-12-07", marginUsdValue: 1 },
      { productId: "z", weekStart: "2026-12-07", marginUsdValue: 1 },
    ])
  })

  it("invalid day throws RangeError with the bad value", () => {
    expect(() =>
      rollUpWeeklyByProduct([{ productId: "p1", day: "not-a-date", marginUsdValue: 1 }])
    ).toThrowError(new RangeError("Invalid day: not-a-date"))

    expect(() =>
      rollUpWeeklyByProduct([{ productId: "p1", day: "2026-02-30", marginUsdValue: 1 }])
    ).toThrowError(new RangeError("Invalid day: 2026-02-30"))

    expect(() =>
      rollUpWeeklyByProduct([{ productId: "p1", day: "2026-1-1", marginUsdValue: 1 }])
    ).toThrowError(new RangeError("Invalid day: 2026-1-1"))
  })
})
