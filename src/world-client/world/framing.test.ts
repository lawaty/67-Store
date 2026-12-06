import { describe, expect, it } from "vitest"
import { MAP, framing } from "./framing"

const sizes = [
  { width: 390, height: 800 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
  { width: 3440, height: 1440 },
]

describe("framing", () => {
  it("never lets the view exceed the map on any common aspect", () => {
    for (const size of sizes) {
      const view = framing(size)
      expect(view.halfWidth * 2).toBeLessThanOrEqual(MAP.width)
      expect(view.groundHalfDepth * 2).toBeLessThanOrEqual(MAP.depth)
      expect(view.zoom).toBeGreaterThan(0)
    }
  })

  it("keeps a meaningful follow range even on an ultrawide screen", () => {
    const ultrawide = framing({ width: 3440, height: 1440 })
    expect(ultrawide.clampX).toBeGreaterThanOrEqual(0)
    expect(ultrawide.clampX).toBeLessThan(MAP.width / 2)
  })

  it("keeps a margin so the rim never sits in frame", () => {
    for (const size of sizes) {
      const view = framing(size)
      expect(view.clampX + view.halfWidth).toBeLessThanOrEqual(MAP.width / 2 - 1.5)
      expect(view.clampZ + view.groundHalfDepth).toBeLessThanOrEqual(MAP.depth / 2 - 1.5)
    }
  })
})
