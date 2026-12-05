import { describe, expect, it } from "vitest"
import {
  COIN_INDEX_BASE,
  DEFAULT_COIN_INDEX,
  DEFAULT_COIN_INDEX_CAP_PERCENT,
  coinValue,
  coinValueUsd,
  coinsForLegacyUsd,
  coinsForUsdtValue,
  nextCoinIndex,
  reservedUsdtValue,
} from "./coin-index"

describe("coin-index", () => {
  it("exports base/default constants", () => {
    expect(COIN_INDEX_BASE).toBe(1_000_000)
    expect(DEFAULT_COIN_INDEX).toBe(1_000_000)
    expect(DEFAULT_COIN_INDEX_CAP_PERCENT).toBe(500)
  })

  it("computes coin value in USD value units from index micro", () => {
    expect(coinValue(COIN_INDEX_BASE)).toBe(1)
    expect(coinValue(1_050_000)).toBe(1)
    expect(coinValue(1_500_000)).toBe(2)
    expect(coinValue(1)).toBe(1)
  })

  it("converts coin value to USD display units", () => {
    expect(coinValueUsd(1)).toBe(0.01)
    expect(coinValueUsd(105)).toBe(1.05)
  })

  it("converts USD value to whole coins by ceiling", () => {
    expect(coinsForLegacyUsd(0, 100)).toBe(0)
    expect(coinsForLegacyUsd(100, 100)).toBe(1)
    expect(coinsForLegacyUsd(101, 100)).toBe(2)
    expect(coinsForLegacyUsd(250, 100)).toBe(3)
  })

  it("computes reserved USDT milli and coins from USDT milli", () => {
    expect(reservedUsdtValue(3, 105)).toBe(3150)
    expect(coinsForUsdtValue(3150, 105)).toBe(3)
    expect(coinsForUsdtValue(3140, 105)).toBe(2)
  })

  it("returns no-op for empty changes", () => {
    expect(nextCoinIndex(1_000_000, [], 500)).toEqual({
      fromIndexMicro: 1_000_000,
      indexMicro: 1_000_000,
      meanRatioPercent: 10_000,
      capped: false,
    })
  })

  it("applies equal-weight mean ratio when under cap", () => {
    const move = nextCoinIndex(
      1_000_000,
      [
        { previousCostValue: 100, currentCostValue: 102 },
        { previousCostValue: 200, currentCostValue: 206 },
      ],
      500,
    )
    expect(move).toEqual({
      fromIndexMicro: 1_000_000,
      indexMicro: 1_025_000,
      meanRatioPercent: 10_250,
      capped: false,
    })
  })

  it("clamps upward moves to cap", () => {
    const move = nextCoinIndex(
      1_000_000,
      [{ previousCostValue: 100, currentCostValue: 120 }],
      500,
    )
    expect(move).toEqual({
      fromIndexMicro: 1_000_000,
      indexMicro: 1_050_000,
      meanRatioPercent: 12_000,
      capped: true,
    })
  })

  it("clamps downward moves to cap", () => {
    const move = nextCoinIndex(
      1_000_000,
      [{ previousCostValue: 100, currentCostValue: 80 }],
      500,
    )
    expect(move).toEqual({
      fromIndexMicro: 1_000_000,
      indexMicro: 950_000,
      meanRatioPercent: 8_000,
      capped: true,
    })
  })

  it("throws RangeError on invalid inputs", () => {
    expect(() => coinValue(0)).toThrow(RangeError)
    expect(() => coinValue(-1)).toThrow(RangeError)
    expect(() => coinValue(1.5)).toThrow(RangeError)
    expect(() => coinValueUsd(0)).toThrow(RangeError)
    expect(() => coinsForLegacyUsd(-1, 100)).toThrow(RangeError)
    expect(() => coinsForLegacyUsd(100, 0)).toThrow(RangeError)
    expect(() => reservedUsdtValue(-1, 100)).toThrow(RangeError)
    expect(() => coinsForUsdtValue(1000, -1)).toThrow(RangeError)
    expect(() => nextCoinIndex(0, [], 500)).toThrow(RangeError)
    expect(() => nextCoinIndex(1_000_000, [], -1)).toThrow(RangeError)
    expect(() => nextCoinIndex(1_000_000, [], 10_001)).toThrow(RangeError)
    expect(() =>
      nextCoinIndex(1_000_000, [{ previousCostValue: 0, currentCostValue: 100 }], 500),
    ).toThrow(RangeError)
    expect(() =>
      nextCoinIndex(1_000_000, [{ previousCostValue: 100, currentCostValue: 0 }], 500),
    ).toThrow(RangeError)
  })
})
