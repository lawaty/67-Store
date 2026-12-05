import { describe, expect, it } from "vitest"
import { costWindowView } from "./cost-history-view"

function w(windowStart: string, minValue: number, avgValue: number, maxValue: number, currentValue: number, updatedAt = windowStart, sampleCount = 1) {
  return { windowStart, windowSeconds: 21600, minValue, avgValue, maxValue, currentValue, sampleCount, updatedAt }
}

describe("costWindowView", () => {
  it("computes current/min/avg/max and newest-first rows", () => {
    const windows = [
      w("2026-01-01T00:00:00.000Z", 1000, 1100, 1200, 1150),
      w("2026-01-01T06:00:00.000Z", 900, 1000, 1300, 950),
      w("2026-01-01T12:00:00.000Z", 980, 1020, 1250, 1010, "2026-01-01T17:59:00.000Z"),
    ]

    const view = costWindowView(windows)

    expect(view.currentValue).toBe(1010)
    expect(view.minValue).toBe(900)
    expect(view.maxValue).toBe(1300)
    expect(view.avgValue).toBe(Math.round((1100 + 1000 + 1020) / 3))
    expect(view.rows.map((r) => r.windowStart)).toEqual([
      "2026-01-01T12:00:00.000Z",
      "2026-01-01T06:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ])
  })

  it("returns newest window as currentWindow", () => {
    const windows = [
      w("2026-01-01T00:00:00.000Z", 1000, 1100, 1200, 1150),
      w("2026-01-01T06:00:00.000Z", 900, 1000, 1300, 950),
      w("2026-01-01T12:00:00.000Z", 980, 1020, 1250, 1010, "2026-01-01T17:59:00.000Z"),
    ]

    const view = costWindowView(windows)

    expect(view.currentWindow).toEqual(windows[2])
  })

  it("returns nulls and empty rows for empty windows", () => {
    expect(costWindowView([])).toEqual({
      currentValue: null,
      minValue: null,
      avgValue: null,
      maxValue: null,
      rows: [],
      currentWindow: null,
    })
  })

  it("returns null currentWindow for empty input", () => {
    expect(costWindowView([]).currentWindow).toBeNull()
  })
})
