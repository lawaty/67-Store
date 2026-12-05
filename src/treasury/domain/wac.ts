/**
 * Weighted average cost (WAC) logic: EGP value per 1 USDT as total basis over
 * total USDT in milli-USDT, rounded half-up, zero when empty, plus COGS and fund/consume.
 */
import { USDT_MILLI_PER_USDT } from "@/shared/usdt"
import { Funding } from "./funding"

export type TreasuryState = {
  readonly usdtValue: number
  readonly basisEgpValue: number
}

export const emptyTreasury: TreasuryState = Object.freeze({
  usdtValue: 0,
  basisEgpValue: 0,
})

function roundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError()
  }
  const result = Math.floor((numerator + denominator / 2) / denominator)
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}

/**
 * Weighted average over every remaining lot: `fund()` accumulates each lot's
 * EGP paid and milli-USDT received, so this is mathematically the same as
 * `(prevUsdt × prevWac + egpPaid) / (prevUsdt + usdtReceived)` expressed in
 * EGP value per 1 USDT.
 */
export function wacEgpValue(state: TreasuryState): number {
  if (!Number.isSafeInteger(state.usdtValue) || !Number.isSafeInteger(state.basisEgpValue)) {
    throw new RangeError()
  }
  if (state.usdtValue === 0) {
    return 0
  }
  const numerator = state.basisEgpValue * USDT_MILLI_PER_USDT
  if (!Number.isSafeInteger(numerator)) {
    throw new RangeError()
  }
  return roundHalfUp(numerator, state.usdtValue)
}

export function cogsEgpValue(costUsdtValue: number, wacEgpValue: number): number {
  if (!Number.isSafeInteger(costUsdtValue) || !Number.isSafeInteger(wacEgpValue)) {
    throw new RangeError()
  }
  const numerator = costUsdtValue * wacEgpValue
  if (!Number.isSafeInteger(numerator)) {
    throw new RangeError()
  }
  return roundHalfUp(numerator, USDT_MILLI_PER_USDT)
}

/**
 * Exact pro-rata EGP basis for `costUsdtValue` of the current treasury.
 * This is the one correct basis debit for a consumption: a single rounding
 * point from the live totals, with no intermediate rounded-WAC step.
 *
 * When `costUsdtValue === state.usdtValue` this returns `state.basisEgpValue`
 * exactly, so draining the treasury always leaves zero basis.
 */
export function proRataBasisEgpValue(costUsdtValue: number, state: TreasuryState): number {
  if (!Number.isSafeInteger(costUsdtValue) || costUsdtValue <= 0) {
    throw new RangeError()
  }
  if (costUsdtValue > state.usdtValue) {
    throw new RangeError()
  }
  const numerator = costUsdtValue * state.basisEgpValue
  if (!Number.isSafeInteger(numerator)) {
    throw new RangeError()
  }
  return roundHalfUp(numerator, state.usdtValue)
}

export function fund(state: TreasuryState, lot: Funding): TreasuryState {
  if (!Number.isSafeInteger(state.usdtValue) || !Number.isSafeInteger(state.basisEgpValue)) {
    throw new RangeError()
  }
  const usdtValue = state.usdtValue + lot.usdtValue
  const basisEgpValue = state.basisEgpValue + lot.egpPaidValue
  if (!Number.isSafeInteger(usdtValue) || !Number.isSafeInteger(basisEgpValue)) {
    throw new RangeError()
  }
  return Object.freeze({ usdtValue, basisEgpValue })
}

export function consume(state: TreasuryState, usdtValue: number): TreasuryState {
  if (!Number.isSafeInteger(state.usdtValue) || !Number.isSafeInteger(state.basisEgpValue)) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(usdtValue)) {
    throw new RangeError()
  }
  if (usdtValue > state.usdtValue) {
    throw new RangeError()
  }
  const cost = proRataBasisEgpValue(usdtValue, state)
  const newUsdt = state.usdtValue - usdtValue
  const newBasis = state.basisEgpValue - cost
  if (!Number.isSafeInteger(newUsdt) || !Number.isSafeInteger(newBasis)) {
    throw new RangeError()
  }
  return Object.freeze({ usdtValue: newUsdt, basisEgpValue: newBasis })
}

export function freeUsdtValue(liveUsdtValue: number | null, recordedUsdtValue: number): number {
  if (liveUsdtValue === null) {
    return 0
  }
  return Math.max(0, liveUsdtValue - recordedUsdtValue)
}

export function availableUsdtValue(recordedUsdtValue: number, reservedUsdtValue: number): number {
  if (!Number.isSafeInteger(recordedUsdtValue) || !Number.isSafeInteger(reservedUsdtValue)) {
    throw new RangeError()
  }
  const result = recordedUsdtValue - reservedUsdtValue
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}

function assertSafeInt(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError()
  }
}

export function headroomUsdtValue(
  recordedUsdtValue: number,
  coinBackingUsdtValue: number,
  totalReserveUsdtValue: number,
): number {
  for (const value of [recordedUsdtValue, coinBackingUsdtValue, totalReserveUsdtValue]) {
    assertSafeInt(value)
    if (value < 0) {
      throw new RangeError()
    }
  }
  return Math.max(0, recordedUsdtValue - coinBackingUsdtValue - totalReserveUsdtValue)
}

/**
 * Sellable USDT = min(live total, book available). When the live total is
 * unknown, no cap is applied and the book available is used.
 */
export function sellableUsdtValue(totalUsdtValue: number | null, availableUsdtValue: number): number {
  if (!Number.isSafeInteger(availableUsdtValue)) {
    throw new RangeError()
  }
  if (totalUsdtValue === null) {
    return availableUsdtValue
  }
  if (!Number.isSafeInteger(totalUsdtValue)) {
    throw new RangeError()
  }
  const result = Math.min(totalUsdtValue, availableUsdtValue)
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}

/**
 * The part of book available USDT not covered by the live total balance.
 * Zero when the live total is unknown or covers available.
 */
export function availableOverTotalUsdtValue(totalUsdtValue: number | null, availableUsdtValue: number): number {
  if (!Number.isSafeInteger(availableUsdtValue)) {
    throw new RangeError()
  }
  if (totalUsdtValue === null) {
    return 0
  }
  if (!Number.isSafeInteger(totalUsdtValue)) {
    throw new RangeError()
  }
  const result = availableUsdtValue - totalUsdtValue
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result > 0 ? result : 0
}
