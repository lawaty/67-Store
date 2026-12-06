import { describe, expect, it } from "vitest"
import { attackSpecFor, meleeHit } from "./combat"
import { heroById } from "./roster"

const target = (id: string, x: number, z: number) => ({ id, x, z })

describe("combat", () => {
  it("hits inside range and arc, misses behind and outside range", () => {
    const spec = { range: 2, halfArc: 0.8, cooldown: 0.5, damage: 1, clip: "attack" as const }
    expect(meleeHit(0, 0, 0, spec, [target("front", 0, -1.5)])).toEqual(["front"])
    expect(meleeHit(0, 0, 0, spec, [target("behind", 0, 1.5)])).toEqual([])
    expect(meleeHit(0, 0, 0, spec, [target("far", 0, -2.5)])).toEqual([])
  })

  it("uses the hero weapon to pick range and animation", () => {
    expect(attackSpecFor(heroById("aria")).clip).toBe("cast")
    expect(attackSpecFor(heroById("kael")).clip).toBe("attack")
    expect(attackSpecFor(heroById("aria")).range).toBeGreaterThan(attackSpecFor(heroById("kael")).range)
  })
})
