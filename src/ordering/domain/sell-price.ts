import { PERCENT_SCALE } from "@/shared/percent"

export type ProductSellPrice = {
  readonly productId: string
  readonly levelKey: string
  readonly reservePercent: number
  readonly profitPercent: number
  readonly currency: string
  readonly confirmedAt: string
}

export type ProductSellPriceInput = {
  readonly productId: string
  readonly levelKey: string
  readonly reservePercent: number
  readonly profitPercent: number
  readonly currency: string
  readonly confirmedAt?: string | Date
}

function requireNonBlankString(value: string): string {
  if (typeof value !== "string") {
    throw new RangeError()
  }
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new RangeError()
  }
  return trimmed
}

export function productSellPrice(input: ProductSellPriceInput): ProductSellPrice {
  const productId = requireNonBlankString(input.productId)
  const levelKey = requireNonBlankString(input.levelKey)
  const currency = requireNonBlankString(input.currency)

  if (
    typeof input.reservePercent !== "number" ||
    !Number.isSafeInteger(input.reservePercent) ||
    input.reservePercent < -PERCENT_SCALE
  ) {
    throw new RangeError()
  }
  if (
    typeof input.profitPercent !== "number" ||
    !Number.isSafeInteger(input.profitPercent) ||
    input.profitPercent < 0
  ) {
    throw new RangeError()
  }

  const rawConfirmedAt = input.confirmedAt ?? new Date().toISOString()
  const confirmedAt =
    rawConfirmedAt instanceof Date
      ? rawConfirmedAt.toISOString()
      : requireNonBlankString(String(rawConfirmedAt))
  return Object.freeze({
    productId,
    levelKey,
    reservePercent: input.reservePercent,
    profitPercent: input.profitPercent,
    currency,
    confirmedAt,
  })
}

export { partitionShares, recommendedSellPrice } from "@/shared/sell-price"
