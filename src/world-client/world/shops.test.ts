import { describe, expect, it } from "vitest"
import { WORLD, laneDistance, riverDistance, terrainHeight } from "./map-layout"
import { SHOPS } from "./shops"

describe("shop manifest", () => {
  it("has unique ids and valid positions", () => {
    const ids = SHOPS.map((shop) => shop.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const shop of SHOPS) {
      const [x, z] = shop.position
      expect(x).toBeGreaterThan(WORLD.play.minX)
      expect(x).toBeLessThan(WORLD.play.maxX)
      expect(z).toBeGreaterThan(WORLD.play.minZ)
      expect(z).toBeLessThan(WORLD.play.maxZ)
      expect(Math.abs(terrainHeight(x, z))).toBeLessThan(1.5)
      expect(laneDistance(x, z)).toBeGreaterThan(2)
      expect(riverDistance(x, z)).toBeGreaterThan(4)
    }
  })

  it("keeps MLBB live and future game portals disabled", () => {
    const pubg = SHOPS.find((shop) => shop.id === "pubg")
    const mlbb = SHOPS.find((shop) => shop.id === "mlbb")
    expect(pubg?.enabled).toBe(false)
    expect(mlbb?.enabled).toBe(true)
    expect(SHOPS.every((shop) => shop.kind === "game")).toBe(true)
  })
})
