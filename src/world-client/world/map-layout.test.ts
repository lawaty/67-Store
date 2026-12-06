import { describe, expect, it } from "vitest"
import { ROSTER, heroById } from "./roster"
import { PLAYER_SPAWN, SHOP_POSITION, WORLD, laneDistance, riverDistance, terrainHeight } from "./map-layout"

describe("4FuN world layout", () => {
  it("keeps the playable spawn and shop on gentle ground", () => {
    expect(Math.abs(terrainHeight(PLAYER_SPAWN[0], PLAYER_SPAWN[1]))).toBeLessThan(1)
    expect(Math.abs(terrainHeight(SHOP_POSITION[0], SHOP_POSITION[1]))).toBeLessThan(1)
  })

  it("lifts the outer ring into cliffs", () => {
    expect(terrainHeight(WORLD.width / 2, 0)).toBeGreaterThan(3)
  })

  it("places the river away from the lane center", () => {
    expect(riverDistance(0, 0)).toBeGreaterThan(10)
    expect(laneDistance(0, 0)).toBeLessThan(4)
  })

  it("has a unique, complete roster", () => {
    const ids = ROSTER.map((hero) => hero.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const hero of ROSTER) {
      expect(hero.name.length).toBeGreaterThan(0)
      expect(hero.scale).toBeGreaterThan(0)
      expect(hero.color).toMatch(/^#[0-9a-f]{6}$/i)
    }
    expect(heroById("missing").id).toBe(ROSTER[0].id)
  })
})
