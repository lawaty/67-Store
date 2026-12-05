import { describe, expect, it } from "vitest"
import { coveragePercent } from "./coverage"

describe("coverage", () => {
  it("100%", () => {
    expect(coveragePercent(10000, 10000)).toBe(10000)
  })

  it("50%", () => {
    expect(coveragePercent(5000, 10000)).toBe(5000)
  })

  it("nothing outstanding", () => {
    expect(coveragePercent(10000, 0)).toBe(10000)
  })

  it("over-coverage above 10000", () => {
    expect(coveragePercent(15000, 10000)).toBe(15000)
  })

  it("throws on bad inputs", () => {
    expect(() => coveragePercent(-1, 10)).toThrow(RangeError)
    expect(() => coveragePercent(10, -1)).toThrow(RangeError)
    expect(() => coveragePercent(1.5, 10)).toThrow(RangeError)
  })
})
