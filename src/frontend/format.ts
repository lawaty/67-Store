/**
 * Shared display formatters for money, signed cents, percents and indices.
 */
import { ceilUsdMilliToMinor, currencyExponent, isCurrencyCode } from "@/shared/money"

const MILLI_PER_UNIT = 1_000

function formatFixed(value: number, digits: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

function formatVariable(value: number, maxDigits: number): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  }).format(value)
}

function formatValue(milli: number, digits: number): string {
  return formatFixed(milli / MILLI_PER_UNIT, digits)
}

export function formatMinor(value: number, currency?: string): string {
  const digits =
    currency !== undefined && isCurrencyCode(currency)
      ? currencyExponent(currency)
      : currencyExponent("USD")
  return formatValue(value, digits)
}

/**
 * Formats a milli-EGP amount as a whole pound: no decimal part, with grouping.
 * Used for the derived storefront EGP price, which is always a whole EGP.
 */
export function formatWholeEgp(milli: number): string {
  return formatValue(milli, 0)
}

/** Display only, treasury USDT quantities. */
export function formatUsdtMilli(milli: number, digits = 3): string {
  return formatValue(milli, digits)
}

export function displayCurrency(currency: string): string {
  return currency === "USD" ? "USDT" : currency
}

export function currencySymbol(currency: string): string {
  return currency === "USD" ? "$" : currency === "EGP" ? "ج.م" : currency
}

export function formatPercent(percent: number, digits = 2): string {
  return `${formatFixed(percent / 100, digits)}%`
}

export function formatSignedPercent(percent: number, digits = 2): string {
  if (percent === 0) return formatPercent(0, digits)
  const formatted = formatPercent(percent, digits)
  return percent > 0 ? `+${formatted}` : formatted
}

export function formatSignedCents(cents: number): string {
  if (cents === 0) return "0¢"
  const formatted = formatVariable(cents, 0)
  return cents > 0 ? `+${formatted}¢` : `${formatted}¢`
}

export function formatSignedMilliCents(milli: number): string {
  if (Math.abs(milli) < 0.05) return "0¢"
  const cents = milli / 10
  const formatted = formatVariable(cents, 2)
  return cents > 0 ? `+${formatted}¢` : `${formatted}¢`
}

export function formatIndex(index: number, digits = 4): string {
  return formatFixed(index, digits)
}

export function formatMilliUsd(milli: number, digits = 3): string {
  return formatValue(milli, digits)
}

export function formatMilliUsdCount(milli: number): string {
  if (!Number.isInteger(milli) || !Number.isSafeInteger(milli) || milli < 0) {
    throw new RangeError("milli must be a non-negative safe integer")
  }
  return `${new Intl.NumberFormat("en-US").format(milli)} mUSDT`
}

export function formatMilliCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("ar-EG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value / MILLI_PER_UNIT)
  } catch (error) {
    if (error instanceof RangeError) {
      return `${new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(value / MILLI_PER_UNIT)} ${currency}`
    }
    throw error
  }
}

export function formatApproxUsdFromMilli(milli: number): string {
  return `~${formatMinor(ceilUsdMilliToMinor(milli) * 10, "USD")}`
}
