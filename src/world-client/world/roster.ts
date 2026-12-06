/**
 * Data-driven hero roster for 4FuN City. Adding an entry adds a character to
 * the world; the selected entry becomes the playable hero.
 */
export type Weapon = "sword" | "staff" | "bow" | "shield"

export type HeroDefinition = {
  readonly id: string
  readonly name: string
  readonly color: string
  readonly accent: string
  readonly weapon: Weapon
  readonly model: string
  readonly home: readonly [number, number]
  readonly scale: number
}

export const ROSTER: readonly HeroDefinition[] = [
  {
    id: "aria",
    name: "Aria",
    color: "#22d3ee",
    accent: "#f8fafc",
    weapon: "staff",
    model: "/models/kaykit/Mage.glb?v=3",
    home: [-11, 4],
    scale: 1.1,
  },
  {
    id: "kael",
    name: "Kael",
    color: "#e879f9",
    accent: "#fde68a",
    weapon: "sword",
    model: "/models/kaykit/Knight.glb?v=3",
    home: [11, -2],
    scale: 1.16,
  },
  {
    id: "nima",
    name: "Nima",
    color: "#fbbf24",
    accent: "#fb923c",
    weapon: "bow",
    model: "/models/kaykit/Rogue.glb?v=3",
    home: [-16, -9],
    scale: 1.08,
  },
  {
    id: "rook",
    name: "Rook",
    color: "#34d399",
    accent: "#a7f3d0",
    weapon: "shield",
    model: "/models/kaykit/Barbarian.glb?v=3",
    home: [17, -10],
    scale: 1.18,
  },
] as const

export function heroById(id: string): HeroDefinition {
  return ROSTER.find((hero) => hero.id === id) ?? ROSTER[0]
}
