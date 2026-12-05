/**
 * Computes the coin index (micro, 1_000_000 = 1.0 = 1 cent per coin) and coin/USD-value
 * conversions. Cost/price inputs are USD value units (cents); treasury USDT outputs use
 * milli-USDT; outputs are safe integers.
 */
import { USDT_MILLI_PER_USD_MINOR } from "@/shared/usdt"

export const COIN_INDEX_BASE = 1_000_000
export const DEFAULT_COIN_INDEX = COIN_INDEX_BASE
export const DEFAULT_COIN_INDEX_CAP_PERCENT = 500

export type CoinIndexChange = {
  previousCostValue: number
  currentCostValue: number
}

export type CoinIndexMove = {
  fromIndexMicro: number
  indexMicro: number
  meanRatioPercent: number
  capped: boolean
}

function assertSafeInteger(value: number, name: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer`)
  }
}

function assertSafePositive(value: number, name: string): void {
  assertSafeInteger(value, name)
  if (value <= 0) {
    throw new RangeError(`${name} must be positive`)
  }
}

function assertSafeNonNegative(value: number, name: string): void {
  assertSafeInteger(value, name)
  if (value < 0) {
    throw new RangeError(`${name} must be non-negative`)
  }
}

export function coinValue(indexMicro: number): number {
  assertSafePositive(indexMicro, "indexMicro")
  return Math.max(1, Math.round(indexMicro / COIN_INDEX_BASE))
}

export function coinValueUsd(coinValue: number): number {
  assertSafePositive(coinValue, "coinValue")
  return coinValue / 100
}

export function coinsForLegacyUsd(usdValue: number, coinValue: number): number {
  assertSafeNonNegative(usdValue, "usdValue")
  assertSafePositive(coinValue, "coinValue")
  if (usdValue === 0) {
    return 0
  }
  const coins = Math.ceil(usdValue / coinValue)
  assertSafeInteger(coins, "coins")
  return coins
}

export function coinsForUsdValue(usdValue: number, coinValue: number): number {
  assertSafeNonNegative(usdValue, "usdValue")
  assertSafePositive(coinValue, "coinValue")
  if (usdValue === 0) {
    return 0
  }
  const coins = Math.ceil(usdValue / (coinValue * USDT_MILLI_PER_USD_MINOR))
  assertSafeInteger(coins, "coins")
  return coins
}

export function reservedUsdtValue(coins: number, coinValue: number): number {
  assertSafeNonNegative(coins, "coins")
  assertSafePositive(coinValue, "coinValue")
  const reserved = coins * coinValue * USDT_MILLI_PER_USD_MINOR
  assertSafeInteger(reserved, "reservedUsdtValue")
  return reserved
}

export function coinsForUsdtValue(usdtValue: number, coinValue: number): number {
  assertSafeNonNegative(usdtValue, "usdtValue")
  assertSafePositive(coinValue, "coinValue")
  const coins = Math.floor(usdtValue / (coinValue * USDT_MILLI_PER_USD_MINOR))
  assertSafeInteger(coins, "coins")
  return coins
}

export function nextCoinIndex(
  indexMicro: number,
  changes: readonly CoinIndexChange[],
  capPercent: number,
): CoinIndexMove {
  assertSafePositive(indexMicro, "indexMicro")
  assertSafeInteger(capPercent, "capPercent")
  if (capPercent < 0 || capPercent > 10_000) {
    throw new RangeError("capPercent must be between 0 and 10000")
  }

  for (const change of changes) {
    assertSafePositive(change.previousCostValue, "previousCostValue")
    assertSafePositive(change.currentCostValue, "currentCostValue")
  }

  if (changes.length === 0) {
    return {
      fromIndexMicro: indexMicro,
      indexMicro,
      meanRatioPercent: 10_000,
      capped: false,
    }
  }

  let ratioSumMicro = 0
  for (const change of changes) {
    const ratioMicro = Math.round(
      (change.currentCostValue * COIN_INDEX_BASE) / change.previousCostValue,
    )
    assertSafeInteger(ratioMicro, "ratioMicro")
    ratioSumMicro += ratioMicro
    assertSafeInteger(ratioSumMicro, "ratioSumMicro")
  }

  const meanRatioMicro = Math.round(ratioSumMicro / changes.length)
  assertSafeInteger(meanRatioMicro, "meanRatioMicro")

  const capDeltaMicro = capPercent * 100
  const minRatioMicro = COIN_INDEX_BASE - capDeltaMicro
  const maxRatioMicro = COIN_INDEX_BASE + capDeltaMicro
  const clampedRatioMicro = Math.min(maxRatioMicro, Math.max(minRatioMicro, meanRatioMicro))
  const capped = clampedRatioMicro !== meanRatioMicro

  const nextIndexMicro = Math.round((indexMicro * clampedRatioMicro) / COIN_INDEX_BASE)
  assertSafePositive(nextIndexMicro, "indexMicro")

  return {
    fromIndexMicro: indexMicro,
    indexMicro: nextIndexMicro,
    meanRatioPercent: Math.round(meanRatioMicro / 100),
    capped,
  }
}
