import { describe, expect, it } from "vitest"
import { startOfMonthInTimeZone } from "./calendar"

describe("startOfMonthInTimeZone", () => {
  it("returns the Cairo month start in winter (UTC+2)", () => {
    const now = new Date("2026-03-15T12:00:00Z")
    expect(startOfMonthInTimeZone(now, "Africa/Cairo").toISOString()).toBe("2026-02-28T22:00:00.000Z")
  })

  it("returns the Cairo month start in summer (UTC+3)", () => {
    const now = new Date("2026-07-15T12:00:00Z")
    expect(startOfMonthInTimeZone(now, "Africa/Cairo").toISOString()).toBe("2026-06-30T21:00:00.000Z")
  })

  it("returns the Cairo month start after DST ends", () => {
    const now = new Date("2026-11-15T12:00:00Z")
    expect(startOfMonthInTimeZone(now, "Africa/Cairo").toISOString()).toBe("2026-10-31T22:00:00.000Z")
  })

  it("rejects an invalid date", () => {
    expect(() => startOfMonthInTimeZone(new Date("nope"), "Africa/Cairo")).toThrow(RangeError)
  })
})
