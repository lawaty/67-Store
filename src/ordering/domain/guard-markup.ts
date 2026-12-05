import { PERCENT_SCALE } from "@/shared/percent"
import { clampInt, roundHalfUp } from "@/shared/rounding"

export type GuardConfig = {
  readonly passThroughPercent: number
  readonly capPercent: number
  readonly floorPercent: number
}

export const GUARD_LIMITS = Object.freeze({
  passThroughPercent: Object.freeze({ min: 0, max: 50_000 }),
  capPercent: Object.freeze({ min: 0, max: 5000 }),
  floorPercent: Object.freeze({ min: 0, max: 5000 }),
})

export const DEFAULT_GUARD_CONFIG: GuardConfig = Object.freeze({
  passThroughPercent: 2500,
  capPercent: 300,
  floorPercent: 300,
})

function isSafeIntInRange(value: number, min: number, max: number): boolean {
  return Number.isSafeInteger(value) && value >= min && value <= max
}

function readField(
  value: unknown,
  fallback: number,
  limit: { readonly min: number; readonly max: number },
): number {
  if (value === undefined) return fallback
  if (typeof value !== "number" || !isSafeIntInRange(value, limit.min, limit.max)) {
    throw new RangeError()
  }
  return value
}

export function guardConfig(input?: Partial<GuardConfig> | null): GuardConfig {
  const source = input ?? {}
  const passThroughPercent = readField(
    source.passThroughPercent,
    DEFAULT_GUARD_CONFIG.passThroughPercent,
    GUARD_LIMITS.passThroughPercent,
  )
  const capPercent = readField(source.capPercent, DEFAULT_GUARD_CONFIG.capPercent, GUARD_LIMITS.capPercent)
  const floorPercent = readField(source.floorPercent, DEFAULT_GUARD_CONFIG.floorPercent, GUARD_LIMITS.floorPercent)
  return Object.freeze({ passThroughPercent, capPercent, floorPercent })
}

export function parseGuardConfig(raw: string | null | undefined): GuardConfig {
  if (raw == null || raw === "") return DEFAULT_GUARD_CONFIG
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return DEFAULT_GUARD_CONFIG
  }
  if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return DEFAULT_GUARD_CONFIG
  }
  try {
    const obj = parsed as Record<string, unknown>
    return guardConfig({
      passThroughPercent: obj.passThroughPercent as number | undefined,
      capPercent: obj.capPercent as number | undefined,
      floorPercent: obj.floorPercent as number | undefined,
    })
  } catch {
    return DEFAULT_GUARD_CONFIG
  }
}

export function serializeGuardConfig(config: GuardConfig): string {
  return JSON.stringify({
    passThroughPercent: config.passThroughPercent,
    capPercent: config.capPercent,
    floorPercent: config.floorPercent,
  })
}

export function marketDeltaPercent(
  marketEgpPerUsdtValue: number | null,
  wacEgpPerUsdtValue: number,
): number {
  if (marketEgpPerUsdtValue === null) return 0
  if (!Number.isSafeInteger(marketEgpPerUsdtValue) || marketEgpPerUsdtValue < 0) {
    throw new RangeError()
  }
  if (!Number.isSafeInteger(wacEgpPerUsdtValue) || wacEgpPerUsdtValue < 0) {
    throw new RangeError()
  }
  if (wacEgpPerUsdtValue === 0) return 0
  return roundHalfUp((marketEgpPerUsdtValue - wacEgpPerUsdtValue) * PERCENT_SCALE, wacEgpPerUsdtValue)
}

// percent on the same hundredths-of-a-percent scale as PERCENT_SCALE / DEFAULT_GUARD_CONFIG (500 = 5%).
export const BASE_RESERVE_PERCENT = 500

export function guardMarkupPercent(
  marketEgpPerUsdtValue: number | null,
  wacEgpPerUsdtValue: number,
  config: GuardConfig,
): number {
  const delta = marketDeltaPercent(marketEgpPerUsdtValue, wacEgpPerUsdtValue)
  const drift = delta === 0 ? 0 : roundHalfUp(config.passThroughPercent * delta, PERCENT_SCALE)
  return BASE_RESERVE_PERCENT + clampInt(drift, -config.floorPercent, config.capPercent)
}
