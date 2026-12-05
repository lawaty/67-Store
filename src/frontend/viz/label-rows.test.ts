import { describe, expect, it } from "vitest"
import { assignLabelRows } from "./label-rows"

describe("assignLabelRows", () => {
  it("keeps far-apart labels on one row", () => {
    expect(
      assignLabelRows(
        [
          { index: 0, center: 10, width: 30 },
          { index: 1, center: 200, width: 30 },
        ],
        8,
      ),
    ).toEqual([0, 0])
  })

  it("moves a label that would overlap the previous one to the next row", () => {
    expect(
      assignLabelRows(
        [
          { index: 0, center: 100, width: 30 },
          { index: 1, center: 120, width: 30 },
        ],
        8,
      ),
    ).toEqual([0, 1])
  })

  it("stacks a cluster across successive rows", () => {
    expect(
      assignLabelRows(
        [
          { index: 0, center: 100, width: 30 },
          { index: 1, center: 110, width: 30 },
          { index: 2, center: 120, width: 30 },
        ],
        8,
      ),
    ).toEqual([0, 1, 2])
  })

  it("returns rows in the original item order", () => {
    expect(
      assignLabelRows(
        [
          { index: 1, center: 120, width: 30 },
          { index: 0, center: 100, width: 30 },
        ],
        8,
      ),
    ).toEqual([0, 1])
  })
})
