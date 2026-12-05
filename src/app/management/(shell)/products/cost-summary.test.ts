import { describe, expect, it } from "vitest"
import { summarizeCostChanges } from "./cost-summary"

describe("summarizeCostChanges", () => {
  it("counts up, down, flat and changed for mixed values", () => {
    const summary = summarizeCostChanges([
      { change: { basis: "rounded", percent: 150, deltaValue: 2 } },
      { change: { basis: "rounded", percent: -50, deltaValue: -1 } },
      { change: { basis: "rounded", percent: 0, deltaValue: 0 } },
      { change: { basis: "rounded", percent: 25, deltaValue: 1 } },
      { change: { basis: "rounded", percent: -10, deltaValue: 0 } },
    ])

    expect(summary).toEqual({ up: 2, down: 2, flat: 1, changed: 4 })
  })

  it("ignores null changes", () => {
    const summary = summarizeCostChanges([
      { change: null },
      { change: null },
      { change: { basis: "rounded", percent: 1, deltaValue: 0 } },
      { change: { basis: "rounded", percent: -1, deltaValue: 0 } },
      { change: { basis: "rounded", percent: 0, deltaValue: 0 } },
    ])

    expect(summary).toEqual({ up: 1, down: 1, flat: 1, changed: 2 })
  })

  it("returns zeros for all-null values", () => {
    expect(
      summarizeCostChanges([{ change: null }, { change: null }]),
    ).toEqual({ up: 0, down: 0, flat: 0, changed: 0 })
  })
})
