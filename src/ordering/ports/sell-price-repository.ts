import type { ProductSellPrice } from "../domain/sell-price"

export type SellPriceRepository = {
  listByProduct(productId: string): Promise<ProductSellPrice[]>
  get(productId: string, levelKey: string): Promise<ProductSellPrice | null>
  replaceAll(productId: string, prices: readonly ProductSellPrice[]): Promise<void>
  deleteForProduct(productId: string): Promise<void>
  referencedLevelKeys?(game: string): Promise<readonly string[]>
}
