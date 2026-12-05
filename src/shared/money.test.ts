import { describe, expect, test } from "vitest"
import fc from "fast-check"
import {
  USD_MILLI_PER_MINOR,
  add,
  ceilUsdMilliToMinor,
  equals,
  floorUsdMilliToMinor,
  isoMinorFromMilli,
  majorToValue,
  milliFromIsoMinor,
  MILLI_PER_UNIT,
  money,
  parsePositiveMajorToMilli,
  subtract,
} from "./money"

describe("money", () => {
  test("money(12340, \"USD\").value === 12340", () => {
    expect(money(12340, "USD").value).toBe(12340)
  })

  test("money(100, \"USD\") returns { value: 100, currency: \"USD\" }", () => {
    expect(money(100, "USD")).toEqual({ value: 100, currency: "USD" })
  })

  test("money throws RangeError for 1.5, NaN, and Infinity", () => {
    expect(() => money(1.5, "USD")).toThrow(RangeError)
    expect(() => money(NaN, "USD")).toThrow(RangeError)
    expect(() => money(Infinity, "USD")).toThrow(RangeError)
  })

  test("add sums two USD amounts", () => {
    const result = add(money(100, "USD"), money(50, "USD"))
    expect(result).toEqual({ value: 150, currency: "USD" })
  })

  test("add throws TypeError when adding USD to EGP", () => {
    expect(() => add(money(100, "USD"), money(50, "EGP"))).toThrow(TypeError)
  })

  test("subtract returns the difference", () => {
    const result = subtract(money(100, "USD"), money(30, "USD"))
    expect(result).toEqual({ value: 70, currency: "USD" })
  })

  test("subtract throws TypeError on mixed currencies", () => {
    expect(() => subtract(money(100, "USD"), money(30, "EGP"))).toThrow(TypeError)
  })

  test("equals is true for the same amount and currency and false when either differs", () => {
    expect(equals(money(100, "USD"), money(100, "USD"))).toBe(true)
    expect(equals(money(100, "USD"), money(200, "USD"))).toBe(false)
    expect(equals(money(100, "USD"), money(100, "EGP"))).toBe(false)
  })

  test("add/subtract reject results outside the safe-integer range", () => {
    const max = Number.MAX_SAFE_INTEGER
    expect(() => add(money(max, "USD"), money(1, "USD"))).toThrow(RangeError)
    expect(() => subtract(money(-max, "USD"), money(1, "USD"))).toThrow(RangeError)
  })

  test("property: for any two small integers a and b, add(money(a,\"USD\"), money(b,\"USD\")).value === a + b", () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -1000, max: 1000 }), (a, b) => {
        expect(add(money(a, "USD"), money(b, "USD")).value).toBe(a + b)
      })
    )
  })

  test("property: add is commutative for same-currency amounts", () => {
    fc.assert(
      fc.property(fc.integer({ min: -1000, max: 1000 }), fc.integer({ min: -1000, max: 1000 }), (a, b) => {
        expect(add(money(a, "USD"), money(b, "USD"))).toEqual(
          add(money(b, "USD"), money(a, "USD"))
        )
      })
    )
  })
})

import { CURRENCY_EXPONENTS, currencyExponent, minorUnitsPerUnit, isCurrencyCode } from "./money"

describe("currency exponents", () => {
  test("JOD has exponent 3, the rest 2", () => {
    expect(CURRENCY_EXPONENTS.JOD).toBe(3)
    for (const c of ["USD", "EGP", "SAR", "AED"] as const) {
      expect(CURRENCY_EXPONENTS[c]).toBe(2)
    }
  })

  test("currencyExponent returns the exponent", () => {
    expect(currencyExponent("JOD")).toBe(3)
    expect(currencyExponent("USD")).toBe(2)
  })

  test("minorUnitsPerUnit returns 10 ** exponent", () => {
    expect(minorUnitsPerUnit("JOD")).toBe(1000)
    expect(minorUnitsPerUnit("USD")).toBe(100)
  })
})

describe("isCurrencyCode", () => {
  test("returns true for supported codes", () => {
    for (const c of ["USD", "EGP", "SAR", "AED", "JOD"]) {
      expect(isCurrencyCode(c)).toBe(true)
    }
  })
  test("returns false for unsupported values", () => {
    for (const v of ["", "EUR", "usd", "GBP"]) {
      expect(isCurrencyCode(v)).toBe(false)
    }
  })
})

describe("MILLI_PER_UNIT", () => {
  test("is 1000", () => {
    expect(MILLI_PER_UNIT).toBe(1000)
  })
})

describe("majorToValue", () => {
  test('majorToValue(12.34, "USD") === 12340', () => {
    expect(majorToValue(12.34, "USD")).toBe(12340)
  })

  test('majorToValue(1.234, "JOD") === 1234', () => {
    expect(majorToValue(1.234, "JOD")).toBe(1234)
  })

  test('majorToValue(4.99, "USD") === 4990', () => {
    expect(majorToValue(4.99, "USD")).toBe(4990)
  })
})

describe("parsePositiveMajorToMilli", () => {
  test("empty/whitespace → null", () => {
    expect(parsePositiveMajorToMilli("")).toBeNull()
    expect(parsePositiveMajorToMilli("   ")).toBeNull()
  })

  test('"0" → null', () => {
    expect(parsePositiveMajorToMilli("0")).toBeNull()
  })

  test("negative → null", () => {
    expect(parsePositiveMajorToMilli("-1")).toBeNull()
    expect(parsePositiveMajorToMilli("-0.5")).toBeNull()
  })

  test('"abc" → null', () => {
    expect(parsePositiveMajorToMilli("abc")).toBeNull()
  })

  test('"1.5" → 1500', () => {
    expect(parsePositiveMajorToMilli("1.5")).toBe(1500)
  })

  test('"0.0005" → 1', () => {
    expect(parsePositiveMajorToMilli("0.0005")).toBe(1)
  })

  test("a huge non-safe value → null", () => {
    expect(parsePositiveMajorToMilli("9007199254740992")).toBeNull()
  })
})

describe("milliFromIsoMinor", () => {
  test('milliFromIsoMinor(1234, "USD") === 12340', () => {
    expect(milliFromIsoMinor(1234, "USD")).toBe(12340)
  })

  test('milliFromIsoMinor(1234, "JOD") === 1234', () => {
    expect(milliFromIsoMinor(1234, "JOD")).toBe(1234)
  })
})

describe("isoMinorFromMilli", () => {
  test('isoMinorFromMilli(12340, "USD") === 1234', () => {
    expect(isoMinorFromMilli(12340, "USD")).toBe(1234)
  })

  test('isoMinorFromMilli(1234, "JOD") === 1234', () => {
    expect(isoMinorFromMilli(1234, "JOD")).toBe(1234)
  })

  test("throws when not exactly representable (e.g. 12345 USD)", () => {
    expect(() => isoMinorFromMilli(12345, "USD")).toThrow(RangeError)
  })

  test("property: isoMinorFromMilli(milliFromIsoMinor(x, c), c) === x for valid x and every currency", () => {
    const currencies = ["USD", "EGP", "SAR", "AED", "JOD"] as const
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100000 }), fc.constantFrom(...currencies), (x, c) => {
        expect(isoMinorFromMilli(milliFromIsoMinor(x, c), c)).toBe(x)
      })
    )
  })
})

describe("USD_MILLI_PER_MINOR and rounding helpers", () => {
  test("USD_MILLI_PER_MINOR is 10", () => {
    expect(USD_MILLI_PER_MINOR).toBe(10)
  })

  test("ceilUsdMilliToMinor rounds up to cents", () => {
    expect(ceilUsdMilliToMinor(2203)).toBe(221)
    expect(ceilUsdMilliToMinor(2200)).toBe(220)
    expect(ceilUsdMilliToMinor(2201)).toBe(221)
    expect(ceilUsdMilliToMinor(9)).toBe(1)
    expect(ceilUsdMilliToMinor(0)).toBe(0)
  })

  test("floorUsdMilliToMinor rounds down to cents", () => {
    expect(floorUsdMilliToMinor(2203)).toBe(220)
    expect(floorUsdMilliToMinor(2209)).toBe(220)
    expect(floorUsdMilliToMinor(9)).toBe(0)
  })

  test("ceilUsdMilliToMinor throws RangeError for non-safe integers", () => {
    expect(() => ceilUsdMilliToMinor(1.5)).toThrow(RangeError)
    expect(() => ceilUsdMilliToMinor(NaN)).toThrow(RangeError)
    expect(() => ceilUsdMilliToMinor(Infinity)).toThrow(RangeError)
  })

  test("floorUsdMilliToMinor throws RangeError for non-safe integers", () => {
    expect(() => floorUsdMilliToMinor(1.5)).toThrow(RangeError)
    expect(() => floorUsdMilliToMinor(NaN)).toThrow(RangeError)
    expect(() => floorUsdMilliToMinor(Infinity)).toThrow(RangeError)
  })
})
