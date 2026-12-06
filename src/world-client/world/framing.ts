/**
 * Pure orthographic framing math. Keeps the tilted ground footprint inside the
 * map so the world edge never drifts into view while the camera follows.
 */
export type ViewSize = { readonly width: number; readonly height: number }
export type Framing = {
  readonly zoom: number
  readonly halfWidth: number
  readonly groundHalfDepth: number
  readonly clampX: number
  readonly clampZ: number
}

export const PITCH_DEGREES = 45
export const VIEW_HEIGHT = 28
export const RIM_MARGIN = 1.5
import { WORLD } from "./map-layout"

export const MAP = { width: WORLD.width, depth: WORLD.depth } as const

export function framing(size: ViewSize, map = MAP, viewHeight = VIEW_HEIGHT): Framing {
  const pitch = (PITCH_DEGREES * Math.PI) / 180
  const maxHalfWidth = map.width / 2 - RIM_MARGIN
  const maxHalfDepth = map.depth / 2 - RIM_MARGIN
  const zoom = Math.max(size.height / viewHeight, size.width / (maxHalfWidth * 2))
  const halfWidth = size.width / (2 * zoom)
  const halfHeight = size.height / (2 * zoom)
  const groundHalfDepth = halfHeight / Math.sin(pitch)
  return {
    zoom,
    halfWidth,
    groundHalfDepth,
    clampX: Math.max(0, maxHalfWidth - halfWidth),
    clampZ: Math.max(0, maxHalfDepth - groundHalfDepth),
  }
}
