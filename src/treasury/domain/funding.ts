/**
 * Funding lot value object: every lot carries the total EGP paid (including
 * fees) alongside the received USDT in milli-USDT. WAC is derived as
 * egpPaidValue * 1000 / usdtValue (EGP value per 1 USDT). All invariants use safe integers.
 */
export { inferredEgpPerUsdtValue } from "@/shared/funding"

export type Funding = {
  readonly id: string
  readonly egpPaidValue: number
  readonly usdtValue: number
  readonly createdAt: string
}

function normalizeIdCreated(input: { id: string; createdAt: string }): { id: string; createdAt: string } {
  if (typeof input.id !== "string" || typeof input.createdAt !== "string") {
    throw new RangeError()
  }
  const id = input.id.trim()
  const createdAt = input.createdAt.trim()
  if (id.length === 0 || createdAt.length === 0) {
    throw new RangeError()
  }
  return { id, createdAt }
}

function assertAmounts(input: {
  egpPaidValue: number
  usdtValue: number
}): void {
  if (!Number.isSafeInteger(input.egpPaidValue) || input.egpPaidValue <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(input.usdtValue) || input.usdtValue <= 0) {
    throw new RangeError()
  }
}

export function funding(input: Funding): Funding {
  const { id, createdAt } = normalizeIdCreated(input)
  assertAmounts(input)

  const { egpPaidValue, usdtValue } = input

  return Object.freeze({
    id,
    egpPaidValue,
    usdtValue,
    createdAt,
  })
}
