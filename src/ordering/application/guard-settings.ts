import { SettingsRepository } from "@/shared/settings-repository"
import {
  DEFAULT_GUARD_CONFIG,
  GUARD_LIMITS,
  guardConfig,
  type GuardConfig,
} from "../domain/guard-markup"
import { DEFAULT_MAX_EFFECTIVE_PERCENT } from "../domain/product-pricing"

export const GUARD_PASS_THROUGH_KEY = "guard:pass-through-percent"
export const GUARD_CAP_PERCENT_KEY = "guard:cap-percent"
export const GUARD_FLOOR_PERCENT_KEY = "guard:floor-percent"
export const MAX_EFFECTIVE_PERCENT_KEY = "pricing:max-effective-percent"

function parseSafeIntInRange(
  raw: string | null,
  min: number,
  max: number,
  fallback: number,
): number {
  if (raw === null || raw.trim() === "") return fallback
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < min || n > max) return fallback
  return n
}

export async function readGuardConfig(settings: SettingsRepository): Promise<GuardConfig> {
  const [passRaw, capRaw, floorRaw] = await Promise.all([
    settings.get(GUARD_PASS_THROUGH_KEY),
    settings.get(GUARD_CAP_PERCENT_KEY),
    settings.get(GUARD_FLOOR_PERCENT_KEY),
  ])

  const passThroughPercent = parseSafeIntInRange(
    passRaw,
    GUARD_LIMITS.passThroughPercent.min,
    GUARD_LIMITS.passThroughPercent.max,
    DEFAULT_GUARD_CONFIG.passThroughPercent,
  )
  const capPercent = parseSafeIntInRange(
    capRaw,
    GUARD_LIMITS.capPercent.min,
    GUARD_LIMITS.capPercent.max,
    DEFAULT_GUARD_CONFIG.capPercent,
  )
  const floorPercent = parseSafeIntInRange(
    floorRaw,
    GUARD_LIMITS.floorPercent.min,
    GUARD_LIMITS.floorPercent.max,
    DEFAULT_GUARD_CONFIG.floorPercent,
  )

  return guardConfig({ passThroughPercent, capPercent, floorPercent })
}

export async function saveGuardConfig(settings: SettingsRepository, config: GuardConfig): Promise<void> {
  const validated = guardConfig(config)
  await Promise.all([
    settings.set(GUARD_PASS_THROUGH_KEY, String(validated.passThroughPercent)),
    settings.set(GUARD_CAP_PERCENT_KEY, String(validated.capPercent)),
    settings.set(GUARD_FLOOR_PERCENT_KEY, String(validated.floorPercent)),
  ])
}

export async function readMaxEffectivePercent(settings: SettingsRepository): Promise<number> {
  const raw = await settings.get(MAX_EFFECTIVE_PERCENT_KEY)
  if (raw === null || raw.trim() === "") return DEFAULT_MAX_EFFECTIVE_PERCENT
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < 0) return DEFAULT_MAX_EFFECTIVE_PERCENT
  return n
}

export async function saveMaxEffectivePercent(settings: SettingsRepository, percent: number): Promise<void> {
  if (!Number.isSafeInteger(percent) || percent < 0) {
    throw new RangeError()
  }
  await settings.set(MAX_EFFECTIVE_PERCENT_KEY, String(percent))
}
