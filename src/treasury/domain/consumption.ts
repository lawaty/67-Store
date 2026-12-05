/**
 * Treasury consumption value object enforcing non-empty identifiers and safe
 * integer milli-USDT/basis/WAC amounts for order cost records.
 */
export type TreasuryConsumption = {
  readonly id: string
  readonly orderId: string
  readonly usdtValue: number
  readonly basisEgpValue: number
  readonly wacEgpValue: number
  readonly createdAt: string
}

export function treasuryConsumption(input: TreasuryConsumption): TreasuryConsumption {
  if (typeof input.id !== "string" || typeof input.orderId !== "string" || typeof input.createdAt !== "string") {
    throw new RangeError()
  }
  const id = input.id.trim()
  const orderId = input.orderId.trim()
  const createdAt = input.createdAt.trim()
  if (id.length === 0 || orderId.length === 0 || createdAt.length === 0) {
    throw new RangeError()
  }

  const { usdtValue, basisEgpValue, wacEgpValue } = input

  if (!Number.isSafeInteger(usdtValue) || usdtValue <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(basisEgpValue) || basisEgpValue < 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(wacEgpValue) || wacEgpValue < 0) {
    throw new RangeError()
  }

  return Object.freeze({
    id,
    orderId,
    usdtValue,
    basisEgpValue,
    wacEgpValue,
    createdAt,
  })
}
