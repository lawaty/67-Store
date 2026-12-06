import { DUMMY_POSITIONS, RIVER, TREES, ROCKS } from "./map-layout"
import { SHOPS } from "./shops"

export type CircleCollider = { readonly kind: "circle"; x: number; z: number; r: number }
export type BoxCollider = { readonly kind: "box"; minX: number; maxX: number; minZ: number; maxZ: number }
export type SegmentCollider = { readonly kind: "segment"; ax: number; az: number; bx: number; bz: number; r: number }
export type Collider = CircleCollider | BoxCollider | SegmentCollider

export const PLAYER_RADIUS = 0.45
export const NPC_RADIUS = 0.45
function pointSegmentDistance(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax
  const dz = bz - az
  const lengthSq = dx * dx + dz * dz
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSq))
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t))
}

export function hitsCollider(x: number, z: number, radius: number, collider: Collider): boolean {
  if (collider.kind === "circle") return Math.hypot(x - collider.x, z - collider.z) < radius + collider.r
  if (collider.kind === "box") {
    const cx = Math.max(collider.minX, Math.min(collider.maxX, x))
    const cz = Math.max(collider.minZ, Math.min(collider.maxZ, z))
    return Math.hypot(x - cx, z - cz) < radius
  }
  return pointSegmentDistance(x, z, collider.ax, collider.az, collider.bx, collider.bz) < radius + collider.r
}

export function isFree(
  x: number,
  z: number,
  radius: number,
  colliders: readonly Collider[],
  extra: readonly Collider[] = [],
): boolean {
  for (const collider of colliders) if (hitsCollider(x, z, radius, collider)) return false
  for (const collider of extra) if (hitsCollider(x, z, radius, collider)) return false
  return true
}

/** Axis-separated move-and-slide; returns the accepted displacement. */
export function resolveMove(
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  colliders: readonly Collider[],
  extra: readonly Collider[] = [],
): { readonly x: number; readonly z: number } {
  if (isFree(x + dx, z + dz, radius, colliders, extra)) return { x: x + dx, z: z + dz }
  if (isFree(x + dx, z, radius, colliders, extra)) return { x: x + dx, z }
  if (isFree(x, z + dz, radius, colliders, extra)) return { x, z: z + dz }
  return { x, z }
}

let cached: Collider[] | null = null

/** Static collisions derived from the same scatter data that renders the props. */
export function staticColliders(): readonly Collider[] {
  if (cached !== null) return cached
  const colliders: Collider[] = []
  for (const tree of TREES) {
    colliders.push({ kind: "circle", x: tree.x, z: tree.z, r: 0.42 * tree.scale })
  }
  for (const rock of ROCKS) {
    colliders.push({ kind: "circle", x: rock.x, z: rock.z, r: 0.55 * rock.scale })
  }
  for (const shop of SHOPS) {
    if (shop.id === "pubg") {
      colliders.push({ kind: "circle", x: shop.position[0], z: shop.position[1], r: 1.6 })
    } else if (shop.id === "mlbb") {
      colliders.push({
        kind: "box",
        minX: shop.position[0] - 4,
        maxX: shop.position[0] + 4,
        minZ: shop.position[1] - 4,
        maxZ: shop.position[1] + 4,
      })
    }
  }
  for (let index = 0; index < RIVER.length - 1; index += 1) {
    const [ax, az] = RIVER[index]
    const [bx, bz] = RIVER[index + 1]
    colliders.push({ kind: "segment", ax, az, bx, bz, r: 2.8 })
  }
  for (const [x, z] of DUMMY_POSITIONS) {
    colliders.push({ kind: "circle", x, z, r: 0.55 })
  }
  cached = colliders
  return colliders
}
