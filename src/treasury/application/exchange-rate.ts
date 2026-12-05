/**
 * Reads the USD/EGP exchange rate from `rate:egp`, falling back to 48.5, and
 * converts USD money to EGP.
 */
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

