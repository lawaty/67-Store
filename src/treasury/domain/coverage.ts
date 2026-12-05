/**
 * Computes treasury coverage percent from balance versus outstanding
 * coins, returning 10000 when none are outstanding and rounding half-up.
 */
export function coveragePercent(balanceUsdtValue: number, coinsOutstandingUsdtValue: number): number {
  if (!Number.isSafeInteger(balanceUsdtValue) || balanceUsdtValue < 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(coinsOutstandingUsdtValue) || coinsOutstandingUsdtValue < 0) {
    throw new RangeError()
  }
  if (coinsOutstandingUsdtValue === 0) {
    return 10000
  }
  const numerator = balanceUsdtValue * 10000
  if (!Number.isSafeInteger(numerator)) {
    throw new RangeError()
  }
  const result = Math.floor((numerator + coinsOutstandingUsdtValue / 2) / coinsOutstandingUsdtValue)
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}
