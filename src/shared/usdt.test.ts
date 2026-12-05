import { describe, expect, test } from "vitest"
import {
  USDT_MILLI_PER_USD_MINOR,
  USDT_MILLI_PER_USDT,
  usdMilliFromUsdtMilli,
  usdMinorFloorFromUsdtMilli,
  usdtMilliFromUsdMilli,
  usdtMilliFromUsdMinor,
} from "./usdt"

describe("usdt constants", () => {
  test("constants are 1000 and 10", () => {
    expect(USDT_MILLI_PER_USDT).toBe(1000)
    expect(USDT_MILLI_PER_USD_MINOR).toBe(10)
  })
})

describe("usdtMilliFromUsdMinor", () => {
  test("converts usd value units to milli-usdt", () => {
    expect(usdtMilliFromUsdMinor(0)).toBe(0)
    expect(usdtMilliFromUsdMinor(1)).toBe(10)
    expect(usdtMilliFromUsdMinor(123)).toBe(1230)
    expect(usdtMilliFromUsdMinor(99999999)).toBe(999999990)
  })
})

describe("usdMinorFloorFromUsdtMilli", () => {
  test("floors milli-usdt to usd value units", () => {
    expect(usdMinorFloorFromUsdtMilli(0)).toBe(0)
    expect(usdMinorFloorFromUsdtMilli(9)).toBe(0)
    expect(usdMinorFloorFromUsdtMilli(10)).toBe(1)
    expect(usdMinorFloorFromUsdtMilli(1234)).toBe(123)
    expect(usdMinorFloorFromUsdtMilli(1239)).toBe(123)
  })
})

describe("usdtMilliFromUsdMilli / usdMilliFromUsdtMilli (identity)", () => {
  test("identity conversions", () => {
    expect(usdtMilliFromUsdMilli(0)).toBe(0)
    expect(usdtMilliFromUsdMilli(12340)).toBe(12340)
    expect(usdMilliFromUsdtMilli(0)).toBe(0)
    expect(usdMilliFromUsdtMilli(12340)).toBe(12340)
  })
})

describe("input validation", () => {
  const invalidValues = [-1, -0.1, 0.5, NaN, Infinity, -Infinity]

  test("usdtMilliFromUsdMinor throws RangeError on negative, non-integer, NaN, Infinity", () => {
    for (const value of invalidValues) {
      expect(() => usdtMilliFromUsdMinor(value)).toThrow(RangeError)
    }
  })

  test("usdMinorFloorFromUsdtMilli throws RangeError on negative, non-integer, NaN, Infinity", () => {
    for (const value of invalidValues) {
      expect(() => usdMinorFloorFromUsdtMilli(value)).toThrow(RangeError)
    }
  })

  test("usdtMilliFromUsdMilli throws RangeError on invalid", () => {
    for (const value of invalidValues) {
      expect(() => usdtMilliFromUsdMilli(value)).toThrow(RangeError)
    }
  })

  test("usdMilliFromUsdtMilli throws RangeError on invalid", () => {
    for (const value of invalidValues) {
      expect(() => usdMilliFromUsdtMilli(value)).toThrow(RangeError)
    }
  })
})

describe("round-trip", () => {
  test("usdMinorFloorFromUsdtMilli(usdtMilliFromUsdMinor(n)) === n for several cent values", () => {
    for (const n of [0, 1, 2, 9, 10, 99, 100, 123, 999, 1234567, 99999999]) {
      expect(usdMinorFloorFromUsdtMilli(usdtMilliFromUsdMinor(n))).toBe(n)
    }
  })

  test("usdMilliFromUsdtMilli(usdtMilliFromUsdMilli(n)) === n", () => {
    for (const n of [0, 1, 12340]) {
      expect(usdMilliFromUsdtMilli(usdtMilliFromUsdMilli(n))).toBe(n)
    }
  })
})
