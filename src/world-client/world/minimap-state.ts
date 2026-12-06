export type MinimapPosition = { readonly x: number; readonly z: number; readonly rotation?: number }

export const minimapState: {
  player: MinimapPosition
  npcs: Array<MinimapPosition | null>
} = {
  player: { x: 0, z: 12, rotation: 0 },
  npcs: [],
}
