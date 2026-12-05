import { describe, expect, it } from "vitest"
import {
  currencySymbol,
  displayCurrency,
  formatApproxUsdFromMilli,
  formatPercent,
  formatIndex,
  formatMilliCurrency,
  formatMilliUsd,
  formatMilliUsdCount,
  formatMinor,
  formatSignedPercent,
  formatSignedCents,
  formatSignedMilliCents,
  formatUsdtMilli,
  formatWholeEgp,
} from "./format"

describe("formatMinor", () => {
  it("formats USD milli with 2 decimals and grouping", () => {
    expect(formatMinor(12340, "USD")).toBe("12.34")
    expect(formatMinor(1234560, "USD")).toBe("1,234.56")
  })

  it("formats EGP milli with 2 decimals", () => {
    expect(formatMinor(1234560, "EGP")).toBe("1,234.56")
  })

  it("falls back to USD 2 decimals for USDT", () => {
    expect(formatMinor(1234560, "USDT")).toBe("1,234.56")
  })

  it("uses 3 decimals for JOD milli", () => {
    expect(formatMinor(1234, "JOD")).toBe("1.234")
    expect(formatMinor(1000, "JOD")).toBe("1.000")
  })

  it("defaults to USD when currency is omitted", () => {
    expect(formatMinor(1000)).toBe("1.00")
  })

  it("shows sub-cent values correctly", () => {
    expect(formatMinor(5, "USD")).toBe("0.01")
    expect(formatMinor(4, "USD")).toBe("0.00")
  })

  it("preserves negative values", () => {
    expect(formatMinor(-1234560, "USD")).toBe("-1,234.56")
    expect(formatMinor(-1234, "JOD")).toBe("-1.234")
  })
})

it("maps USD to USDT and leaves other currencies", () => {
  expect(displayCurrency("USD")).toBe("USDT")
  expect(displayCurrency("EGP")).toBe("EGP")
})

describe("currencySymbol", () => {
  it("returns $ for USD", () => {
    expect(currencySymbol("USD")).toBe("$")
  })

  it("returns ج.م for EGP", () => {
    expect(currencySymbol("EGP")).toBe("ج.م")
  })

  it("passes unknown codes through", () => {
    expect(currencySymbol("SAR")).toBe("SAR")
  })
})

describe("formatPercent", () => {
  it("formats 100 percent as 1.00%", () => {
    expect(formatPercent(100)).toBe("1.00%")
  })

  it("uses 2 digits by default", () => {
    expect(formatPercent(500)).toBe("5.00%")
    expect(formatPercent(0)).toBe("0.00%")
  })

  it("honours custom digits", () => {
    expect(formatPercent(100, 0)).toBe("1%")
    expect(formatPercent(100, 4)).toBe("1.0000%")
  })
})

describe("formatSignedPercent", () => {
  it("signs positive values with +", () => {
    expect(formatSignedPercent(500)).toBe("+5.00%")
  })

  it("signs negative values with -", () => {
    expect(formatSignedPercent(-500)).toBe("-5.00%")
  })

  it("leaves zero unsigned", () => {
    expect(formatSignedPercent(0)).toBe("0.00%")
  })
})

describe("formatIndex", () => {
  it("uses 4 digits by default", () => {
    expect(formatIndex(1)).toBe("1.0000")
    expect(formatIndex(1.23456)).toBe("1.2346")
  })

  it("groups the integer part", () => {
    expect(formatIndex(1234.5)).toBe("1,234.5000")
  })

  it("honours custom digits", () => {
    expect(formatIndex(1.2345, 2)).toBe("1.23")
  })
})

describe("formatUsdtMilli", () => {
  it("formats milli-USDT treasury quantities at 3 decimals by default", () => {
    expect(formatUsdtMilli(1234)).toBe("1.234")
    expect(formatUsdtMilli(1000)).toBe("1.000")
    expect(formatUsdtMilli(999)).toBe("0.999")
    expect(formatUsdtMilli(0)).toBe("0.000")
  })

  it("preserves negative values", () => {
    expect(formatUsdtMilli(-1234)).toBe("-1.234")
  })
})

describe("formatMilliUsd", () => {
  it("formats 2_203 as 2.203", () => {
    expect(formatMilliUsd(2_203)).toBe("2.203")
  })

  it("formats 704 as 0.704", () => {
    expect(formatMilliUsd(704)).toBe("0.704")
  })

  it("formats 1_000 as 1.000", () => {
    expect(formatMilliUsd(1_000)).toBe("1.000")
  })

  it("honours a custom digit count", () => {
    expect(formatMilliUsd(1_235, 2)).toBe("1.24")
  })
})

describe("formatSignedCents", () => {
  it("signs positive cents with +", () => {
    expect(formatSignedCents(1)).toBe("+1¢")
  })

  it("keeps the minus on negative cents", () => {
    expect(formatSignedCents(-2)).toBe("-2¢")
  })

  it("leaves zero unsigned", () => {
    expect(formatSignedCents(0)).toBe("0¢")
  })
})

describe("formatSignedMilliCents", () => {
  it("converts milli-USD to cents with trimmed decimals", () => {
    expect(formatSignedMilliCents(3)).toBe("+0.3¢")
  })

  it("drops the decimal for whole cents", () => {
    expect(formatSignedMilliCents(10)).toBe("+1¢")
  })

  it("keeps up to two decimals", () => {
    expect(formatSignedMilliCents(25)).toBe("+2.5¢")
  })

  it("signs negatives", () => {
    expect(formatSignedMilliCents(-25)).toBe("-2.5¢")
  })

  it("rounds small values to two decimals", () => {
    expect(formatSignedMilliCents(0.36)).toBe("+0.04¢")
  })

  it("renders sub-half-cent magnitudes as unsigned zero", () => {
    expect(formatSignedMilliCents(-0.04)).toBe("0¢")
  })

  it("leaves zero unsigned", () => {
    expect(formatSignedMilliCents(0)).toBe("0¢")
  })
})

describe("formatMilliUsdCount", () => {
  it("formats milli-USD counts with grouping and mUSDT suffix", () => {
    expect(formatMilliUsdCount(3)).toBe("3 mUSDT")
    expect(formatMilliUsdCount(10)).toBe("10 mUSDT")
    expect(formatMilliUsdCount(1203)).toBe("1,203 mUSDT")
    expect(formatMilliUsdCount(0)).toBe("0 mUSDT")
  })

  it("throws RangeError for negative or non-integer values", () => {
    expect(() => formatMilliUsdCount(-1)).toThrow(RangeError)
    expect(() => formatMilliUsdCount(1.5)).toThrow(RangeError)
  })
})

describe("formatMilliCurrency", () => {
  it("matches Intl.NumberFormat ar-EG currency formatting for values and currencies", () => {
    const cases = [
      { value: 0, currency: "EGP" },
      { value: 1500, currency: "EGP" },
      { value: 1234567, currency: "EGP" },
      { value: 0, currency: "USD" },
      { value: 1500, currency: "USD" },
      { value: 1234567, currency: "USD" },
    ] as const

    for (const { value, currency } of cases) {
      expect(formatMilliCurrency(value, currency)).toBe(
        new Intl.NumberFormat("ar-EG", {
          style: "currency",
          currency,
          maximumFractionDigits: 2,
        }).format(value / 1000),
      )
    }
  })

  it("does not throw for non-ISO codes and includes the number and code", () => {
    const result = formatMilliCurrency(1_500, "USDT")
    expect(result).toContain("USDT")
    expect(result).toBe(
      `${new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(1_500 / 1000)} USDT`,
    )
  })

  it("still uses currency format for ISO codes", () => {
    expect(formatMilliCurrency(1_500, "EGP")).toBe(
      new Intl.NumberFormat("ar-EG", {
        style: "currency",
        currency: "EGP",
        maximumFractionDigits: 2,
      }).format(1_500 / 1000),
    )
  })
})

describe("formatApproxUsdFromMilli", () => {
  it("ceils milli-USD to cents and prefixes with ~", () => {
    expect(formatApproxUsdFromMilli(2203)).toBe("~2.21")
    expect(formatApproxUsdFromMilli(2200)).toBe("~2.20")
    expect(formatApproxUsdFromMilli(2201)).toBe("~2.21")
    expect(formatApproxUsdFromMilli(9)).toBe("~0.01")
    expect(formatApproxUsdFromMilli(0)).toBe("~0.00")
  })
})

describe("formatWholeEgp", () => {
  it("formats milli-EGP as whole pounds with grouping", () => {
    expect(formatWholeEgp(582000)).toBe("582")
    expect(formatWholeEgp(607000)).toBe("607")
    expect(formatWholeEgp(1234000)).toBe("1,234")
    expect(formatWholeEgp(0)).toBe("0")
  })
})
