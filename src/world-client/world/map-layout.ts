/**
 * One home for the world's geometry facts: map size, lane and river splines,
 * shop and spawn points, and the deterministic prop scatter.
 */
export const WORLD = {
  width: 112,
  depth: 88,
  play: { minX: -22, maxX: 22, minZ: -15, maxZ: 15 },
} as const

export const PLAYER_SPAWN: readonly [number, number] = [0, 12]
export const SHOP_POSITION: readonly [number, number] = [14, 9]

export const RIVER: readonly (readonly [number, number])[] = [
  [-34, -24],
  [-20, -20],
  [-8, -19],
  [6, -18],
  [20, -20],
  [34, -25],
]

export const LANE: readonly (readonly [number, number])[] = [
  [-22, 22],
  [-13, 12],
  [-4, 2],
  [4, -8],
  [10, -18],
  [17, -28],
]

export const BRIDGE: readonly [number, number] = [6, -18]

const TAU = Math.PI * 2

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export function distanceToPolyline(
  x: number,
  z: number,
  points: readonly (readonly [number, number])[],
): number {
  let best = Infinity
  for (let index = 0; index < points.length - 1; index += 1) {
    const [ax, az] = points[index]
    const [bx, bz] = points[index + 1]
    const dx = bx - ax
    const dz = bz - az
    const lengthSq = dx * dx + dz * dz
    const t = lengthSq === 0 ? 0 : clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1)
    const px = ax + dx * t
    const pz = az + dz * t
    best = Math.min(best, Math.hypot(x - px, z - pz))
  }
  return best
}

export function riverDistance(x: number, z: number): number {
  return distanceToPolyline(x, z, RIVER)
}

export function laneDistance(x: number, z: number): number {
  return distanceToPolyline(x, z, LANE)
}

/** Playable ground stays gentle; the outer ring lifts into cliffs. */
export function terrainHeight(x: number, z: number): number {
  const edge = Math.max((Math.abs(x) - 30) / 14, (Math.abs(z) - 24) / 12)
  const lift = smoothstep(0, 1, edge) * 7.5
  const ripple = Math.sin(x * 0.38) * Math.cos(z * 0.31) * 0.22 + Math.sin(x * 0.14 + z * 0.23) * 0.32
  const central = smoothstep(8, 26, Math.hypot(x, z))
  const river = Math.max(0, 1 - riverDistance(x, z) / 4.5)
  return -0.16 + lift + ripple * (0.2 + central) - river * 1.1
}

type Scatter = { x: number; z: number; scale: number; rotation: number; tone: number }

function scatter(count: number, minRadius: number, maxRadius: number, seed: number): Scatter[] {
  const result: Scatter[] = []
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * TAU + Math.sin(index * 12.9898 + seed) * 0.4
    const radius = minRadius + ((index * 37 + seed * 19) % 100) / 100 * (maxRadius - minRadius)
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius * 0.72
    if (laneDistance(x, z) < 4 || riverDistance(x, z) < 4) continue
    if (Math.hypot(x - SHOP_POSITION[0], z - SHOP_POSITION[1]) < 8) continue
    result.push({
      x,
      z,
      scale: 0.7 + ((index * 17 + seed) % 70) / 100,
      rotation: (index * 1.7 + seed) % TAU,
      tone: (index * 13 + seed) % 100,
    })
  }
  return result
}

export const TREES = scatter(32, 30, 46, 3)
export const ROCKS = scatter(44, 26, 48, 11)
export const GRASS = scatter(520, 8, 38, 5)
export const FLOWERS = scatter(100, 10, 34, 17)
export const DUMMY_POSITIONS: readonly (readonly [number, number])[] = [
  [6, -5],
  [10, -3],
  [2, -7],
]

export const HERO_STAGE: readonly [number, number] = [0, 0]
