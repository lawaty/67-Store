/**
 * Port for persisting and querying catalogue products, including upserts and
 * deactivating products no longer present in a synced catalogue.
 */
export interface ProductRepository {
  upsertMany(products: readonly Product[]): Promise<Product[]>
  listActive(game: string): Promise<Product[]>
  listAll(game: string): Promise<Product[]>
  /** Returns matching products by id; duplicate ids are ignored (one result per matching product). */
  findByIds(ids: readonly string[]): Promise<Product[]>
  deactivateExcept(game: string, keepIds: readonly string[]): Promise<number>
  appendCostHistory(rows: readonly { productId: string; costValue: number; amountValue?: number | null; currency: string }[]): Promise<void>
}

export type ProductCostChange = { productId: string; previousCostValue: number; currentCostValue: number }

export type ProductCostHistoryRow = {
  readonly id: string
  readonly productId?: string
  readonly costValue: number
  readonly amountValue?: number | null
  readonly currency?: string
  readonly recordedAt: string | Date
}

export type CostHistoryReader = {
  listCostChangesSince(lastIndexedAt: string | null): Promise<readonly ProductCostChange[]>
  latestCostRecordedAt(): Promise<string | null>
  listByProduct?(productId: string, limit: number): Promise<readonly ProductCostHistoryRow[]>
}

import { Product } from "../domain/product"
