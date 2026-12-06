import type { MessageKey } from "@/i18n/dictionary"
import { SHOP_POSITION } from "./map-layout"

export type ShopKind = "game"
export type ShopVariant = "bazaar" | "portal"

export type ShopSpec = {
  readonly id: string
  readonly kind: ShopKind
  readonly variant: ShopVariant
  readonly labelKey: MessageKey
  readonly nearKey: MessageKey
  readonly position: readonly [number, number]
  readonly facing: number
  readonly radius: number
  readonly enabled: boolean
  readonly gameId?: string
}

/**
 * Add a game portal here as each game goes live. MLBB owns the flagship
 * bazaar (diamonds + news); PUBG is the first future portal.
 */
export const SHOPS: readonly ShopSpec[] = [
  {
    id: "mlbb",
    kind: "game",
    variant: "bazaar",
    labelKey: "home.city.mlbbShop",
    nearKey: "home.city.nearMlbb",
    position: SHOP_POSITION,
    facing: 0,
    radius: 5,
    enabled: true,
    gameId: "mlbb",
  },
  {
    id: "pubg",
    kind: "game",
    variant: "portal",
    labelKey: "home.city.nearPubg",
    nearKey: "home.city.nearPubg",
    position: [-14, -9],
    facing: 0,
    radius: 3.8,
    enabled: false,
    gameId: "pubg",
  },
] as const
