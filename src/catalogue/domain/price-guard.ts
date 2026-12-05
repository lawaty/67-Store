/**
 * Computes price drift percent and classifies a synced vs live price
 * as ok, held, or stale, treating currency mismatch or missing live data as stale.
 */
import { Money } from "../../shared/money"

export type PriceGuardResult =
  | { readonly status: "ok"; readonly driftPercent: number }
  | { readonly status: "held"; readonly driftPercent: number }
  | { readonly status: "stale" }

export function driftPercent(syncedValue: number, liveValue: number): number {
  if (
    !Number.isSafeInteger(syncedValue) ||
    syncedValue <= 0 ||
    !Number.isSafeInteger(liveValue) ||
    liveValue < 0
  ) {
    throw new RangeError()
  }
  return Math.floor((Math.abs(liveValue - syncedValue) * 10000 + syncedValue / 2) / syncedValue)
}

export function guardPrice(
  synced: Money,
  live: Money | null,
  tolerancePercent: number,
): PriceGuardResult {
  if (!Number.isSafeInteger(synced.value) || synced.value <= 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(tolerancePercent) || tolerancePercent < 0) {
    throw new RangeError()
  }
  if (live !== null) {
    if (!Number.isSafeInteger(live.value) || live.value < 0) {
      throw new RangeError()
    }
  }

  if (live === null) {
    return { status: "stale" }
  }
  if (live.currency !== synced.currency) {
    return { status: "stale" }
  }

  const drift = driftPercent(synced.value, live.value)
  if (drift <= tolerancePercent) {
    return { status: "ok", driftPercent: drift }
  }
  return { status: "held", driftPercent: drift }
}
