import type { HeroDefinition } from "./roster"
import { DUMMY_POSITIONS } from "./map-layout"

export type AttackSpec = {
  readonly range: number
  readonly halfArc: number
  readonly cooldown: number
  readonly damage: number
  readonly clip: "attack" | "cast"
}

export type CombatTarget = { readonly id: string; readonly x: number; readonly z: number }

export const DUMMY_IDS = DUMMY_POSITIONS.map((_, index) => `dummy-${index}`)

export function attackSpecFor(hero: HeroDefinition): AttackSpec {
  if (hero.weapon === "staff") return { range: 3.8, halfArc: 0.8, cooldown: 0.65, damage: 1, clip: "cast" }
  if (hero.weapon === "bow") return { range: 3.1, halfArc: 0.9, cooldown: 0.32, damage: 1, clip: "attack" }
  if (hero.weapon === "shield") return { range: 2.1, halfArc: 1.2, cooldown: 0.55, damage: 2, clip: "attack" }
  return { range: 2.3, halfArc: 1.1, cooldown: 0.4, damage: 2, clip: "attack" }
}

/** Melee/cast arc test in world space; facing is the hero group's Y rotation. */
export function meleeHit(
  x: number,
  z: number,
  facing: number,
  spec: AttackSpec,
  targets: readonly CombatTarget[],
): string[] {
  const hits: string[] = []
  for (const target of targets) {
    const dx = target.x - x
    const dz = target.z - z
    if (Math.hypot(dx, dz) > spec.range) continue
    const bearing = Math.atan2(-dx, -dz)
    const diff = Math.atan2(Math.sin(bearing - facing), Math.cos(bearing - facing))
    if (Math.abs(diff) <= spec.halfArc) hits.push(target.id)
  }
  return hits
}
