/** Rounds halves toward +∞ (integer result); unit-agnostic over integer value units. */
export function roundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError()
  }
  const result = Math.floor((numerator + denominator / 2) / denominator)
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}

/** Clamps an integer value to [min, max]; unit-agnostic, assumes integer inputs. */
export function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
