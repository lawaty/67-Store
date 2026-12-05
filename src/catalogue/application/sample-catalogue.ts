import type { Product } from "@/catalogue/domain/product"
import type { TrackingService } from "@/tracking"

export const PRODUCT_COST_SERIES_KEY = "product-cost"

export function createCatalogueSample(deps: {
  fetchCatalogue: (game: string) => Promise<readonly Product[]>
  tracking: Pick<TrackingService, "getSeries" | "recordSample">
  now: () => Date
}): (games: readonly string[]) => Promise<{ game: string; sampled: number; skipped: boolean }[]> {
  return async (games) => {
    const series = await deps.tracking.getSeries(PRODUCT_COST_SERIES_KEY)
    if (series === null) {
      throw new Error("Unknown tracking series: product-cost")
    }
    if (!series.enabled) {
      return games.map((game) => ({ game, sampled: 0, skipped: true }))
    }

    const results: { game: string; sampled: number; skipped: boolean }[] = []
    for (const game of games) {
      const products = await deps.fetchCatalogue(game)
      if (products.length === 0) {
        results.push({ game, sampled: 0, skipped: true })
        continue
      }
      const at = deps.now()
      for (const product of products) {
        const value = product.costValue ?? product.cost.value * 10
        await deps.tracking.recordSample({
          seriesKey: PRODUCT_COST_SERIES_KEY,
          subjectKey: product.id,
          at,
          value,
        })
      }
      results.push({ game, sampled: products.length, skipped: false })
    }
    return results
  }
}
