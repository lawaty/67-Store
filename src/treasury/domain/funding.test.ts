import { describe, expect, it } from "vitest"
import { funding, inferredEgpPerUsdtValue } from "./funding"

describe("funding", () => {
  it("returns a frozen copy", () => {
    const input = {
      id: "lot-1",
      egpPaidValue: 2500000,
      usdtValue: 5000000,
      createdAt: "2026-01-01T00:00:00Z",
    }
    const result = funding(input)
    expect(result).toEqual(input)
    expect(result).not.toBe(input)
    expect(Object.isFrozen(result)).toBe(true)
  })

  it("trims id and createdAt", () => {
    const result = funding({
      id: "  lot-1  ",
      egpPaidValue: 100,
      usdtValue: 1000,
      createdAt: "  now  ",
    })
    expect(result.id).toBe("lot-1")
    expect(result.createdAt).toBe("now")
  })

  it("throws RangeError for empty id or createdAt", () => {
    const base = {
      egpPaidValue: 100,
      usdtValue: 1000,
      createdAt: "now",
    }
    expect(() => funding({ ...base, id: "   " })).toThrow(RangeError)
    expect(() => funding({ ...base, id: "x", createdAt: "   " })).toThrow(RangeError)
  })

  it("throws RangeError for non-positive egpPaidValue/usdtValue", () => {
    const base = {
      id: "x",
      egpPaidValue: 100,
      usdtValue: 1000,
      createdAt: "now",
    }
    expect(() => funding({ ...base, egpPaidValue: 0 })).toThrow(RangeError)
    expect(() => funding({ ...base, egpPaidValue: -1 })).toThrow(RangeError)
    expect(() => funding({ ...base, egpPaidValue: 1.5 })).toThrow(RangeError)
    expect(() => funding({ ...base, usdtValue: 0 })).toThrow(RangeError)
    expect(() => funding({ ...base, usdtValue: -1 })).toThrow(RangeError)
    expect(() => funding({ ...base, usdtValue: 1.5 })).toThrow(RangeError)
  })
})

describe("inferredEgpPerUsdtValue", () => {
  it("returns egpPaid * 1000 / usdtValue, rounded half-up", () => {
    expect(inferredEgpPerUsdtValue(250000, 50000)).toBe(5000)
    expect(inferredEgpPerUsdtValue(105, 1000)).toBe(105)
    expect(inferredEgpPerUsdtValue(1, 1000)).toBe(1)
    expect(inferredEgpPerUsdtValue(150, 1000)).toBe(150)
    expect(inferredEgpPerUsdtValue(1, 30)).toBe(33) // 1000/30 = 33.33 -> 33
    expect(inferredEgpPerUsdtValue(2, 30)).toBe(67) // 2000/30 = 66.66 -> 67
  })

  it("rejects non-safe or invalid amounts", () => {
    expect(() => inferredEgpPerUsdtValue(-1, 1000)).toThrow(RangeError)
    expect(() => inferredEgpPerUsdtValue(1.5, 1000)).toThrow(RangeError)
    expect(() => inferredEgpPerUsdtValue(100, 0)).toThrow(RangeError)
    expect(() => inferredEgpPerUsdtValue(100, -10)).toThrow(RangeError)
    expect(() => inferredEgpPerUsdtValue(100, 1.5)).toThrow(RangeError)
    expect(() => inferredEgpPerUsdtValue(Number.MAX_SAFE_INTEGER, 10)).toThrow(RangeError)
  })
})
