/**
 * Reads the USD/EGP exchange rate from `rate:egp`, falling back to 48.5, and
 * converts USD money to EGP.
 */
import { MILLI_PER_UNIT, milliFromIsoMinor } from "@/shared/money"
import { SettingsRepository } from "@/shared/settings-repository"

export const DEFAULT_EGP_RATE = 48.5
export const EGP_RATE_KEY = "rate:egp"

export async function readEgpRate(settings: SettingsRepository): Promise<number> {
  const raw = await settings.get(EGP_RATE_KEY)
  if (raw === null) {
    return DEFAULT_EGP_RATE
  }
  const n = Number(raw)
  if (!Number.isFinite(n) || n <= 0) {
    return DEFAULT_EGP_RATE
  }
  return n
}

export function egpRateFromWac(wacEgpValue: number): number | null {
  if (!Number.isSafeInteger(wacEgpValue) || wacEgpValue <= 0) return null
  return milliFromIsoMinor(wacEgpValue, "EGP") / MILLI_PER_UNIT
}


