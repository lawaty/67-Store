import type { ProductActivityEntry } from "../domain/product-activity"

export type ProductActivityRepository = {
  append(entries: readonly ProductActivityEntry[]): Promise<void>
  listByProduct(productId: string, limit: number): Promise<ProductActivityEntry[]>
}
