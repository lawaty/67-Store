import type { ProductReserveMovement, ProductReserveMovementKind } from "@/treasury/domain/product-reserve"

export class DuplicateProductReserveMovementError extends Error {
  constructor() {
    super("duplicate product reserve movement")
  }
}

export type ProductReserveBucket = {
  readonly productId: string
  readonly ceilingValue: number | null
  readonly currency: string
  readonly createdAt: string
  readonly updatedAt: string
}

export type ProductReserveRepository = {
  getBucket(productId: string): Promise<ProductReserveBucket | null>
  upsertBucket(input: { productId: string; currency: string; ceilingValue?: number | null }): Promise<ProductReserveBucket>
  setCeiling(productId: string, ceilingValue: number | null): Promise<void>
  listBuckets(): Promise<readonly ProductReserveBucket[]>
  balance(productId: string): Promise<number>
  totalBalance(): Promise<number>
  overflowTotal(productId: string): Promise<number>
  appendMovement(movement: ProductReserveMovement): Promise<void>
  findMovement(orderId: string, kind: ProductReserveMovementKind): Promise<ProductReserveMovement | null>
  listMovements(productId: string, limit: number): Promise<readonly ProductReserveMovement[]>
  listRecent(limit: number): Promise<readonly ProductReserveMovement[]>
}
