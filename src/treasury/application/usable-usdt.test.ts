import { describe, expect, test, vi } from "vitest"
import { readAvailableUsdtValue } from "./usable-usdt"

describe("readAvailableUsdtValue", () => {
  test("returns recorded USDT minus outstanding in milli-USDT", async () => {
    const deps = {
      recordedUsdt: async () => 700000,
      coinsOutstanding: async () => 10,
      coinValue: async () => 100,
    }
    await expect(readAvailableUsdtValue(deps)).resolves.toBe(690000)
  })

  test("uses recorded funds, not a live balance source", async () => {
    const deps = {
      recordedUsdt: async () => 40000,
      coinsOutstanding: async () => 10,
      coinValue: async () => 100,
    }
    await expect(readAvailableUsdtValue(deps)).resolves.toBe(30000)
  })

  test("handles a different coin index", async () => {
    const deps = {
      recordedUsdt: async () => 500000,
      coinsOutstanding: async () => 10,
      coinValue: async () => 20,
    }
    // reserved: 10 coins * 20 value * 10 = 2000 milli-USDT
    await expect(readAvailableUsdtValue(deps)).resolves.toBe(498000)
  })

  test("returns negative when recorded USDT is below outstanding", async () => {
    const deps = {
      recordedUsdt: async () => 5000,
      coinsOutstanding: async () => 10,
      coinValue: async () => 100,
    }
    await expect(readAvailableUsdtValue(deps)).resolves.toBe(-5000)
  })

  test("calls each dependency once", async () => {
    const recordedUsdt = vi.fn(async () => 700000)
    const coinsOutstanding = vi.fn(async () => 10)
    const coinValue = vi.fn(async () => 100)
    await readAvailableUsdtValue({ recordedUsdt, coinsOutstanding, coinValue })
    expect(recordedUsdt).toHaveBeenCalledTimes(1)
    expect(coinsOutstanding).toHaveBeenCalledTimes(1)
    expect(coinValue).toHaveBeenCalledTimes(1)
  })

  test("subtracts the optional market-risk reserve from available USDT", async () => {
    const deps = {
      recordedUsdt: async () => 10000,
      coinsOutstanding: async () => 0,
      coinValue: async () => 100,
      reserveUsdtValue: async () => 10000,
    }
    await expect(readAvailableUsdtValue(deps)).resolves.toBe(0)
  })
})
