/**
 * Value-USDT is for treasury USDT quantities; product prices remain USD cents
 * and must not use this module.
 *
 * The system assumes 1 USD = 1 USDT for coin value, so milli-USD and milli-USDT
 * are the same magnitude: the conversions below are guarded identities that
 * exist to keep that assumption visible at call sites.
 */
export const USDT_MILLI_PER_USDT = 1000
export const USDT_MILLI_PER_USD_MINOR = 10

function assertNonNegativeSafeInteger(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError()
  }
}

export function usdtMilliFromUsdMinor(usdValue: number): number {
  assertNonNegativeSafeInteger(usdValue)
  const usdtValue = usdValue * USDT_MILLI_PER_USD_MINOR
  if (!Number.isSafeInteger(usdtValue)) {
    throw new RangeError()
  }
  return usdtValue
}

export function usdMinorFloorFromUsdtMilli(usdtValue: number): number {
  assertNonNegativeSafeInteger(usdtValue)
  return Math.floor(usdtValue / USDT_MILLI_PER_USD_MINOR)
}

// Guarded identities (1 USD = 1 USDT). Slated for removal of the legacy
// helpers above in the final money unit.
export function usdtMilliFromUsdMilli(value: number): number {
  assertNonNegativeSafeInteger(value)
  return value
}

export function usdMilliFromUsdtMilli(value: number): number {
  assertNonNegativeSafeInteger(value)
  return value
}
