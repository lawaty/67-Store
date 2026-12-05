/**
 * UI-safe funding math: derives the effective EGP-per-USDT rate (EGP value per
 * 1 USDT, rounded half-up) from primitive totals. No domain object dependency;
 * `src/treasury/domain/funding.ts` delegates to this so the core and UI render
 * the same value.
 */
import { USDT_MILLI_PER_USDT } from "@/shared/usdt"

export function inferredEgpPerUsdtValue(egpPaidValue: number, usdtValue: number): number {
  if (!Number.isSafeInteger(egpPaidValue) || egpPaidValue < 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(usdtValue) || usdtValue <= 0) {
    throw new RangeError()
  }
  const numerator = egpPaidValue * USDT_MILLI_PER_USDT
  if (!Number.isSafeInteger(numerator)) {
    throw new RangeError()
  }
  const result = Math.floor((numerator + usdtValue / 2) / usdtValue)
  if (!Number.isSafeInteger(result)) {
    throw new RangeError()
  }
  return result
}
