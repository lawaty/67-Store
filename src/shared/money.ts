/**
 * The only constructor for money: integer milli units (1/1000 of the major
 * unit) plus an ISO currency code. Floats are rejected so rounding happens
 * once, at the boundary.
 */
export type CurrencyCode = "USD" | "EGP" | "SAR" | "AED" | "JOD"

export type Money = { readonly value: number; readonly currency: CurrencyCode }

export const CURRENCY_EXPONENTS: Readonly<Record<CurrencyCode, number>> = {
  USD: 2, EGP: 2, SAR: 2, AED: 2, JOD: 3,
}

export function currencyExponent(currency: CurrencyCode): number {
  return CURRENCY_EXPONENTS[currency]
}

export function minorUnitsPerUnit(currency: CurrencyCode): number {
  return 10 ** currencyExponent(currency)
}

export const MILLI_PER_UNIT = 1000

export function majorToValue(value: number, currency: CurrencyCode): number {
  // Value is 1/1000 of the major unit for every currency in the union; the
  // currency argument is retained for API parity and validation at call sites.
  void currency
  return Math.round(value * MILLI_PER_UNIT)
}

/**
 * Parses a required positive major-unit form value into integer milli.
 * Returns null when the input is empty, non-finite, non-positive, or not a safe integer.
 */
export function parsePositiveMajorToMilli(input: string, currency: CurrencyCode = "EGP"): number | null {
  const text = input.trim()
  if (text === "") return null
  const value = Number(text)
  if (!Number.isFinite(value) || value <= 0) return null
  const milli = majorToValue(value, currency)
  return Number.isSafeInteger(milli) && milli > 0 ? milli : null
}

export function milliFromIsoMinor(value: number, currency: CurrencyCode): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError()
  }
  const milli = value * 10 ** (3 - currencyExponent(currency))
  if (!Number.isSafeInteger(milli)) {
    throw new RangeError()
  }
  return milli
}

export function isoMinorFromMilli(milli: number, currency: CurrencyCode): number {
  if (!Number.isSafeInteger(milli)) {
    throw new RangeError()
  }
  const divisor = 10 ** (3 - currencyExponent(currency))
  const result = milli / divisor
  if (!Number.isInteger(result) || !Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}

/** Rounds a milli amount to the nearest ISO value unit (legacy storage boundary). */
export function roundMilliToIsoMinor(milli: number, currency: CurrencyCode): number {
  assertSafeIntegerValue(milli)
  const divisor = 10 ** (3 - currencyExponent(currency))
  return divisor === 1 ? milli : Math.round(milli / divisor)
}

/** Rounds a milli amount up to the ISO value unit (legacy storage boundary). */
export function ceilMilliToIsoMinor(milli: number, currency: CurrencyCode): number {
  assertSafeIntegerValue(milli)
  const divisor = 10 ** (3 - currencyExponent(currency))
  return divisor === 1 ? milli : Math.ceil(milli / divisor)
}

export function isCurrencyCode(value: string): value is CurrencyCode {
  return value === "USD" || value === "EGP" || value === "SAR" || value === "AED" || value === "JOD"
}

export function money(value: number, currency: CurrencyCode): Money {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError()
  }
  return { value, currency }
}

export function add(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new TypeError()
  }
  const value = a.value + b.value
  if (!Number.isSafeInteger(value)) {
    throw new RangeError()
  }
  return { value, currency: a.currency }
}

export function subtract(a: Money, b: Money): Money {
  if (a.currency !== b.currency) {
    throw new TypeError()
  }
  const value = a.value - b.value
  if (!Number.isSafeInteger(value)) {
    throw new RangeError()
  }
  return { value, currency: a.currency }
}

export function equals(a: Money, b: Money): boolean {
  return a.value === b.value && a.currency === b.currency
}

export const USD_MILLI_PER_MINOR = 10

function assertSafeIntegerValue(milli: number): void {
  if (!Number.isSafeInteger(milli)) {
    throw new RangeError()
  }
}

// Edge helpers retained temporarily; milli -> ISO value. Slated for removal in
// the final money unit.
export function ceilUsdMilliToMinor(milli: number): number {
  assertSafeIntegerValue(milli)
  return Math.ceil(milli / USD_MILLI_PER_MINOR)
}

export function floorUsdMilliToMinor(milli: number): number {
  assertSafeIntegerValue(milli)
  return Math.floor(milli / USD_MILLI_PER_MINOR)
}

export function toEgp(usd: Money, rate: number): Money {
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new RangeError()
  }
  return money(Math.round(usd.value * rate), "EGP")
}

/**
 * Converts a USD amount to EGP and rounds UP to the next whole pound.
 * The returned value is milli-EGP and is always a multiple of MILLI_PER_UNIT,
 * so a whole-EGP price never carries a fractional pound.
 */
export function toWholeEgpCeil(usd: Money, rate: number): Money {
  if (!Number.isFinite(rate) || rate <= 0) {
    throw new RangeError()
  }
  const egpMilli = usd.value * rate
  const result = Math.ceil(egpMilli / MILLI_PER_UNIT) * MILLI_PER_UNIT
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return money(result, "EGP")
}
