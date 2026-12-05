export type ProductActivityKind =
  | "AVAILABLE"
  | "UNAVAILABLE"
  | "CEILING_SET"
  | "CEILING_RESET"
  | "PRICE_PUBLISHED"

export type ProductActivityEntry = {
  readonly id?: string
  readonly productId: string
  readonly kind: ProductActivityKind
  readonly orderId?: string
  readonly value?: number
  readonly currency?: string
  readonly note?: string
  readonly actor?: string
  readonly createdAt: string
}

const PRODUCT_ACTIVITY_KINDS: readonly ProductActivityKind[] = [
  "AVAILABLE",
  "UNAVAILABLE",
  "CEILING_SET",
  "CEILING_RESET",
  "PRICE_PUBLISHED",
]

export function parseProductActivityKind(value: string): ProductActivityKind | null {
  return (PRODUCT_ACTIVITY_KINDS as readonly string[]).includes(value)
    ? (value as ProductActivityKind)
    : null
}
