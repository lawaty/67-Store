/**
 * A rate is an exact integer in hundredths of a percent: 2000 means 20.00%.
 * Rates are never stored or compared as floating-point fractions; display and
 * input convert at their own boundary through these helpers.
 */
export const PERCENT_SCALE = 10_000

/** Converts a displayed percent (20.5) to the stored integer (2050). */
export function percentFromDisplay(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError()
  }
  const percent = Math.round(value * 100)
  if (!Number.isSafeInteger(percent)) {
    throw new RangeError()
  }
  return percent
}

/** Converts the stored integer (2050) to a displayed percent (20.5). */
export function percentToDisplay(percent: number): number {
  if (!Number.isSafeInteger(percent)) {
    throw new RangeError()
  }
  return percent / 100
}
