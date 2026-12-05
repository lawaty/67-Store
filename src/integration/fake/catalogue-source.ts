/**
 * Sandbox catalogue source selling only MLBB with eight fixed USD products (four diamonds and four packs),
 * built through the domain product factory so they pass domain validation.
 */
import { CatalogueSource } from "@/catalogue"
import { product } from "@/catalogue"
import { money } from "../../shared/money"

const FIXED_SYNCED_AT = "2026-11-07T00:00:00.000Z"

export function createFakeCatalogueSource(): CatalogueSource {
  return async (game: string) => {
    if (game !== "mlbb") {
      return []
    }
    return [
      product({
        id: "mlbb:fake-86",
        distributorId: "fake-86",
        name: "86",
        cost: money(99, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-172",
        distributorId: "fake-172",
        name: "172",
        cost: money(199, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-257",
        distributorId: "fake-257",
        name: "257",
        cost: money(299, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-706",
        distributorId: "fake-706",
        name: "706",
        cost: money(799, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-3503",
        distributorId: "fake-3503",
        name: "Weekly Elite Pack",
        cost: money(75, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-2819",
        distributorId: "fake-2819",
        name: "Weekly",
        cost: money(141, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-3502",
        distributorId: "fake-3502",
        name: "Monthly Elite Pack",
        cost: money(367, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
      product({
        id: "mlbb:fake-2811",
        distributorId: "fake-2811",
        name: "Twilight",
        cost: money(747, "USD"),
        game,
        active: true,
        syncedAt: new Date(FIXED_SYNCED_AT),
      }),
    ]
  }
}
