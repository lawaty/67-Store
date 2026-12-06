import { describe, expect, it } from "vitest"
import { PLAYER_RADIUS, hitsCollider, isFree, resolveMove, staticColliders } from "./colliders"

const box = { kind: "box" as const, minX: 0, maxX: 2, minZ: 0, maxZ: 2 }
const circle = { kind: "circle" as const, x: 5, z: 0, r: 1 }

describe("collision", () => {
  it("detects circle and box overlaps", () => {
    expect(hitsCollider(5, 0, PLAYER_RADIUS, circle)).toBe(true)
    expect(hitsCollider(6.5, 0, PLAYER_RADIUS, circle)).toBe(false)
    expect(hitsCollider(-0.1, 1, PLAYER_RADIUS, box)).toBe(true)
    expect(hitsCollider(-0.5, 1, PLAYER_RADIUS, box)).toBe(false)
  })

  it("slides along a blocked axis instead of stopping completely", () => {
    const moved = resolveMove(-0.5, -0.5, 0.2, 0.2, PLAYER_RADIUS, [box])
    expect(moved.x).toBe(-0.3)
    expect(moved.z).toBe(-0.5)
  })

  it("never leaves a mover inside a collider", () => {
    const p = resolveMove(1, 3, 0, -2, PLAYER_RADIUS, [box])
    expect(isFree(p.x, p.z, PLAYER_RADIUS, [box])).toBe(true)
  })

  it("keeps the spawn and merchant approach free", () => {
    const colliders = staticColliders()
    expect(isFree(0, 12, PLAYER_RADIUS, colliders)).toBe(true)
    expect(isFree(9.2, 9, PLAYER_RADIUS, colliders)).toBe(true)
  })
})
