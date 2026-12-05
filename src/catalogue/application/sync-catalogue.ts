/**
 * Syncs a game's catalogue by upserting fetched products and deactivating
 * missing ones, refusing to sync when the fetched catalogue is empty.
 */
import { Product } from "../domain/product"
import { ProductRepository } from "../ports/product-repository"
import { CatalogueSource } from "../ports/catalogue-source"
import { ProductActivityRepository } from "../ports/product-activity-repository"
import type { ProductActivityEntry } from "../domain/product-activity"

export function createCatalogueSync(deps: {
  products: ProductRepository
  fetchCatalogue: CatalogueSource
  productActivity: ProductActivityRepository
  afterHistory?: () => Promise<void>
}): (game: string) => Promise<{ synced: number; deactivated: number }> {
  const performSync = async (game: string): Promise<{ synced: number; deactivated: number }> => {
    const products = await deps.fetchCatalogue(game)
    if (products.length === 0) {
      throw new RangeError("Refusing to sync an empty catalogue")
    }
    const previous = await deps.products.listAll(game)
    const previousActive = new Map(previous.map((p) => [p.id, p.active === true]))
    const keepIds = new Set(products.map((p) => p.id))

    await deps.products.upsertMany(products)
    const deactivated = await deps.products.deactivateExcept(
      game,
      products.map((p) => p.id)
    )
    await deps.products.appendCostHistory(
      products.map((p) => ({ productId: p.id, costValue: p.cost.value, amountValue: p.costValue ?? null, currency: p.cost.currency }))
    )

    const now = new Date().toISOString()
    const entries: ProductActivityEntry[] = []
    for (const p of products) {
      if (previousActive.get(p.id) !== true) {
        entries.push({ productId: p.id, kind: "AVAILABLE", createdAt: now })
      }
    }
    for (const p of previous) {
      if (p.active === true && !keepIds.has(p.id)) {
        entries.push({ productId: p.id, kind: "UNAVAILABLE", createdAt: now })
      }
    }
    if (entries.length > 0) {
      await deps.productActivity.append(entries)
    }

    if (deps.afterHistory) {
      await deps.afterHistory()
    }
    return { synced: products.length, deactivated }
  }

  const locks = new Map<string, Promise<unknown>>()
  return async (game: string): Promise<{ synced: number; deactivated: number }> => {
    const previous = locks.get(game) ?? Promise.resolve()
    const current = previous.catch(() => undefined).then(() => performSync(game))
    locks.set(game, current)
    try {
      return await current
    } finally {
      if (locks.get(game) === current) {
        locks.delete(game)
      }
    }
  }
}
