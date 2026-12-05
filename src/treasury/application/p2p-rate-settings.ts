/**
 * Owns the manual P2P rate key (`rate:usdt:p2p`) and the 90-day history key
 * (`rate:usdt:p2p:history`), with helpers for last-known and bounded history.
 */
import { SettingsRepository } from "@/shared/settings-repository"

export const P2P_RATE_MANUAL_KEY = "rate:usdt:p2p"
export const P2P_RATE_LAST_KEY = "rate:usdt:p2p:last"
export const P2P_RATE_HISTORY_KEY = "rate:usdt:p2p:history"
export const P2P_WINDOW_DAYS_KEY = "rate:usdt:p2p:window_days"
export const P2P_WINDOW_HOURS_KEY = "rate:usdt:p2p:window_hours"
export const P2P_SYNC_INTERVAL_SECONDS_KEY = "rate:usdt:p2p:sync_interval_seconds"
export const P2P_OUTLIER_SIGMA_KEY = "p2p:outlier_sigma"

// Aliases following the rate: prefix convention.
export const P2P_RATE_WINDOW_DAYS_KEY = P2P_WINDOW_DAYS_KEY
export const P2P_RATE_WINDOW_HOURS_KEY = P2P_WINDOW_HOURS_KEY
export const P2P_RATE_SYNC_INTERVAL_SECONDS_KEY = P2P_SYNC_INTERVAL_SECONDS_KEY

import {
  DEFAULT_P2P_OUTLIER_SIGMA,
  MAX_P2P_OUTLIER_SIGMA,
  MAX_P2P_SYNC_INTERVAL_SECONDS,
  MAX_P2P_WINDOW_HOURS,
  MIN_P2P_OUTLIER_SIGMA,
  MIN_P2P_SYNC_INTERVAL_SECONDS,
  MIN_P2P_WINDOW_HOURS,
} from "@/shared/p2p-settings"

export const DEFAULT_P2P_WINDOW_DAYS = 1
export const DEFAULT_P2P_WINDOW_HOURS = 24
export const DEFAULT_P2P_SYNC_INTERVAL_SECONDS = 300
export const MIN_P2P_WINDOW_DAYS = 1
export const MAX_P2P_WINDOW_DAYS = 30
export {
  DEFAULT_P2P_OUTLIER_SIGMA,
  MAX_P2P_OUTLIER_SIGMA,
  MAX_P2P_SYNC_INTERVAL_SECONDS,
  MAX_P2P_WINDOW_HOURS,
  MIN_P2P_OUTLIER_SIGMA,
  MIN_P2P_SYNC_INTERVAL_SECONDS,
  MIN_P2P_WINDOW_HOURS,
}
export const RECOMMENDED_P2P_SYNC_INTERVAL_SECONDS = 300

export type P2pTrackingWindow = {
  windowStart: Date
  minValue: number
  maxValue: number
  avgValue: number
  currentValue: number
  sampleWeight: number
  metadata: unknown
}

/** Rate fields kept as *Value for compatibility but values are milli-EGP per USDT. */
export type P2pHistoryPoint = {
  readonly day: string
  readonly hour?: string
  readonly egpPerUsdtValue: number
  readonly minEgpPerUsdtValue?: number
  readonly avgEgpPerUsdtValue?: number
  readonly maxEgpPerUsdtValue?: number
  readonly offerCount?: number
  readonly priceSumValue?: number
  readonly stdDevEgpPerUsdtValue?: number
  readonly outlierCount?: number
  readonly lastObservedAt?: string
}

function isValidHourString(hour: unknown): hour is string {
  if (typeof hour !== "string") return false
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:00:00.000Z$/.test(hour)) return false
  return !Number.isNaN(Date.parse(hour))
}

function isPositiveSafeIntegerString(raw: string): boolean {
  if (!/^-?\d+$/.test(raw)) {
    return false
  }
  const n = BigInt(raw)
  if (n <= BigInt(0)) {
    return false
  }
  const num = Number(raw)
  if (!Number.isSafeInteger(num)) {
    return false
  }
  return true
}


export async function readP2pManualOverride(settings: SettingsRepository): Promise<number | null> {
  const raw = await settings.get(P2P_RATE_MANUAL_KEY)
  if (raw === null) {
    return null
  }
  if (typeof raw !== "string") {
    return null
  }
  const trimmed = raw.trim()
  if (!isPositiveSafeIntegerString(trimmed)) {
    return null
  }
  const n = Number(trimmed)
  // Legacy stored values are ISO value (×10 to milli); new values are milli.
  return n < 20000 ? n * 10 : n
}

export async function readP2pLastKnown(
  settings: SettingsRepository,
): Promise<{ readonly value: number; readonly at: string } | null> {
  const raw = await settings.get(P2P_RATE_LAST_KEY)
  if (raw === null) {
    return null
  }
  if (typeof raw !== "string") {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== "object" || parsed === null) {
    return null
  }
  const obj = parsed as Record<string, unknown>
  const value = obj.value
  if (!("at" in obj)) {
    return null
  }
  const at = obj.at
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null
  }
  if (!Number.isSafeInteger(value) || value <= 0) {
    return null
  }
  if (typeof at !== "string") {
    return null
  }
  const t = Date.parse(at)
  if (Number.isNaN(t)) {
    return null
  }
  return { value, at }
}

export async function writeP2pLastKnown(settings: SettingsRepository, value: number, at: string): Promise<void> {
  await settings.set(P2P_RATE_LAST_KEY, JSON.stringify({ value, at }))
}

function isPositiveSafeInteger(n: unknown): n is number {
  if (typeof n !== "number") {
    return false
  }
  if (!Number.isInteger(n)) {
    return false
  }
  if (!Number.isSafeInteger(n)) {
    return false
  }
  if (n <= 0) {
    return false
  }
  return true
}

function isNonNegativeSafeInteger(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && Number.isSafeInteger(n) && n >= 0
}

function asPositiveSafeInteger(n: unknown): number | null {
  return isPositiveSafeInteger(n) ? n : null
}

function asNonNegativeSafeInteger(n: unknown): number | null {
  return isNonNegativeSafeInteger(n) ? n : null
}

function isLegacyHistoryPoint(obj: Record<string, unknown>): boolean {
  const rateFields = [obj.egpPerUsdtValue, obj.minEgpPerUsdtValue, obj.avgEgpPerUsdtValue, obj.maxEgpPerUsdtValue]
  let max = 0
  for (const value of rateFields) {
    if (typeof value === "number" && Number.isFinite(value)) {
      if (value > max) max = value
    }
  }
  return max > 0 && max < 20000
}

export async function readP2pHistory(settings: SettingsRepository): Promise<readonly P2pHistoryPoint[]> {
  const raw = await settings.get(P2P_RATE_HISTORY_KEY)
  if (raw === null) {
    return []
  }
  if (typeof raw !== "string") {
    return []
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) {
    return []
  }
  const result: P2pHistoryPoint[] = []
  for (const item of parsed) {
    if (typeof item !== "object" || item === null) {
      continue
    }
    const obj = item as Record<string, unknown>
    if (!("day" in obj) || !("egpPerUsdtValue" in obj)) {
      continue
    }
    const day = obj.day
    const egpPerUsdtRaw = asPositiveSafeInteger(obj.egpPerUsdtValue)
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00.000Z`))) {
      continue
    }
    if (egpPerUsdtRaw === null) {
      continue
    }
    const legacy = isLegacyHistoryPoint(obj)
    const scale = legacy ? 10 : 1
    const point: {
      day: string
      hour?: string
      egpPerUsdtValue: number
      minEgpPerUsdtValue?: number
      avgEgpPerUsdtValue?: number
      maxEgpPerUsdtValue?: number
      offerCount?: number
      priceSumValue?: number
      stdDevEgpPerUsdtValue?: number
      outlierCount?: number
      lastObservedAt?: string
    } = { day, egpPerUsdtValue: egpPerUsdtRaw * scale }
    if ("hour" in obj && obj.hour !== undefined && obj.hour !== null) {
      if (isValidHourString(obj.hour)) {
        point.hour = obj.hour
      }
    }
    const min = asPositiveSafeInteger(obj.minEgpPerUsdtValue)
    if (min !== null) point.minEgpPerUsdtValue = min * scale
    const avg = asPositiveSafeInteger(obj.avgEgpPerUsdtValue)
    if (avg !== null) point.avgEgpPerUsdtValue = avg * scale
    const max = asPositiveSafeInteger(obj.maxEgpPerUsdtValue)
    if (max !== null) point.maxEgpPerUsdtValue = max * scale
    const offerCount = asPositiveSafeInteger(obj.offerCount)
    if (offerCount !== null) point.offerCount = offerCount
    const priceSumValue = asPositiveSafeInteger(obj.priceSumValue)
    if (priceSumValue !== null) point.priceSumValue = priceSumValue * scale
    const stdDevEgpPerUsdtValue = asNonNegativeSafeInteger(obj.stdDevEgpPerUsdtValue)
    if (stdDevEgpPerUsdtValue !== null) point.stdDevEgpPerUsdtValue = stdDevEgpPerUsdtValue * scale
    const outlierCount = asNonNegativeSafeInteger(obj.outlierCount)
    if (outlierCount !== null) point.outlierCount = outlierCount
    if (typeof obj.lastObservedAt === "string" && !Number.isNaN(Date.parse(obj.lastObservedAt))) {
      point.lastObservedAt = obj.lastObservedAt
    }
    result.push(point)
  }
  return result
}

export function pointTimestampMs(p: P2pHistoryPoint): number {
  if (typeof p.lastObservedAt === "string" && !Number.isNaN(Date.parse(p.lastObservedAt))) {
    return Date.parse(p.lastObservedAt)
  }
  if (isValidHourString(p.hour)) {
    return Date.parse(p.hour)
  }
  return Date.parse(`${p.day}T23:59:59.999Z`)
}

// Settings helpers
export async function readP2pWindowDays(settings: SettingsRepository): Promise<number> {
  const raw = await settings.get(P2P_WINDOW_DAYS_KEY)
  if (raw === null) return DEFAULT_P2P_WINDOW_DAYS
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < MIN_P2P_WINDOW_DAYS || n > MAX_P2P_WINDOW_DAYS) {
    return DEFAULT_P2P_WINDOW_DAYS
  }
  return n
}

export async function readP2pWindowHours(settings: SettingsRepository): Promise<number> {
  const raw = await settings.get(P2P_WINDOW_HOURS_KEY)
  if (raw !== null) {
    const n = Number(raw)
    if (Number.isSafeInteger(n) && n >= MIN_P2P_WINDOW_HOURS && n <= MAX_P2P_WINDOW_HOURS) {
      return n
    }
  }
  // Legacy fallback: window_days 1..30 -> hours
  const legacyRaw = await settings.get(P2P_WINDOW_DAYS_KEY)
  if (legacyRaw !== null) {
    const n = Number(legacyRaw)
    if (Number.isSafeInteger(n) && n >= MIN_P2P_WINDOW_DAYS && n <= MAX_P2P_WINDOW_DAYS) {
      return n * 24
    }
  }
  return DEFAULT_P2P_WINDOW_HOURS
}

export async function readP2pSyncIntervalSeconds(settings: SettingsRepository): Promise<number> {
  const raw = await settings.get(P2P_SYNC_INTERVAL_SECONDS_KEY)
  if (raw === null) return DEFAULT_P2P_SYNC_INTERVAL_SECONDS
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < MIN_P2P_SYNC_INTERVAL_SECONDS || n > MAX_P2P_SYNC_INTERVAL_SECONDS) {
    return DEFAULT_P2P_SYNC_INTERVAL_SECONDS
  }
  return n
}

export async function writeP2pWindowDays(settings: SettingsRepository, days: number): Promise<void> {
  if (!Number.isSafeInteger(days) || days < MIN_P2P_WINDOW_DAYS || days > MAX_P2P_WINDOW_DAYS) {
    throw new RangeError("windowDays must be an integer between 1 and 30")
  }
  await settings.set(P2P_WINDOW_DAYS_KEY, String(days))
}

export async function writeP2pWindowHours(settings: SettingsRepository, hours: number): Promise<void> {
  if (!Number.isSafeInteger(hours) || hours < MIN_P2P_WINDOW_HOURS || hours > MAX_P2P_WINDOW_HOURS) {
    throw new RangeError("windowHours must be an integer between 1 and 720")
  }
  await settings.set(P2P_WINDOW_HOURS_KEY, String(hours))
  await settings.delete(P2P_WINDOW_DAYS_KEY)
}

export async function writeP2pSyncIntervalSeconds(settings: SettingsRepository, seconds: number): Promise<void> {
  if (!Number.isSafeInteger(seconds) || seconds < MIN_P2P_SYNC_INTERVAL_SECONDS || seconds > MAX_P2P_SYNC_INTERVAL_SECONDS) {
    throw new RangeError(
      `syncIntervalSeconds must be an integer between ${MIN_P2P_SYNC_INTERVAL_SECONDS} and ${MAX_P2P_SYNC_INTERVAL_SECONDS}`,
    )
  }
  await settings.set(P2P_SYNC_INTERVAL_SECONDS_KEY, String(seconds))
}

export async function readP2pOutlierSigma(settings: SettingsRepository): Promise<number> {
  const raw = await settings.get(P2P_OUTLIER_SIGMA_KEY)
  if (raw === null) return DEFAULT_P2P_OUTLIER_SIGMA
  const n = Number(raw)
  if (!Number.isSafeInteger(n) || n < MIN_P2P_OUTLIER_SIGMA || n > MAX_P2P_OUTLIER_SIGMA) {
    return DEFAULT_P2P_OUTLIER_SIGMA
  }
  return n
}

export async function writeP2pOutlierSigma(settings: SettingsRepository, sigma: number): Promise<void> {
  if (!Number.isSafeInteger(sigma) || sigma < MIN_P2P_OUTLIER_SIGMA || sigma > MAX_P2P_OUTLIER_SIGMA) {
    throw new RangeError("outlierSigma must be an integer between 1 and 5")
  }
  await settings.set(P2P_OUTLIER_SIGMA_KEY, String(sigma))
}

export type P2pSettings = {
  readonly windowHours: number
  readonly minWindowHours: number
  readonly maxWindowHours: number
  readonly syncIntervalSeconds: number
  readonly minSyncIntervalSeconds: number
  readonly maxSyncIntervalSeconds: number
  readonly recommendedSyncIntervalSeconds: number
  readonly outlierSigma: number
  readonly minOutlierSigma: number
  readonly maxOutlierSigma: number
}

export async function readP2pSettings(settings: SettingsRepository): Promise<P2pSettings> {
  const [windowHours, syncIntervalSeconds, outlierSigma] = await Promise.all([
    readP2pWindowHours(settings),
    readP2pSyncIntervalSeconds(settings),
    readP2pOutlierSigma(settings),
  ])
  return {
    windowHours,
    minWindowHours: MIN_P2P_WINDOW_HOURS,
    maxWindowHours: MAX_P2P_WINDOW_HOURS,
    syncIntervalSeconds,
    minSyncIntervalSeconds: MIN_P2P_SYNC_INTERVAL_SECONDS,
    maxSyncIntervalSeconds: MAX_P2P_SYNC_INTERVAL_SECONDS,
    recommendedSyncIntervalSeconds: RECOMMENDED_P2P_SYNC_INTERVAL_SECONDS,
    outlierSigma,
    minOutlierSigma: MIN_P2P_OUTLIER_SIGMA,
    maxOutlierSigma: MAX_P2P_OUTLIER_SIGMA,
  }
}

export async function writeP2pSettings(
  settings: SettingsRepository,
  input: { windowHours: number; syncIntervalSeconds: number; outlierSigma: number },
): Promise<void> {
  if (!Number.isSafeInteger(input.windowHours) || input.windowHours < MIN_P2P_WINDOW_HOURS || input.windowHours > MAX_P2P_WINDOW_HOURS) {
    throw new RangeError("windowHours must be an integer between 1 and 720")
  }
  if (
    !Number.isSafeInteger(input.syncIntervalSeconds) ||
    input.syncIntervalSeconds < MIN_P2P_SYNC_INTERVAL_SECONDS ||
    input.syncIntervalSeconds > MAX_P2P_SYNC_INTERVAL_SECONDS
  ) {
    throw new RangeError(
      `syncIntervalSeconds must be an integer between ${MIN_P2P_SYNC_INTERVAL_SECONDS} and ${MAX_P2P_SYNC_INTERVAL_SECONDS}`,
    )
  }
  if (!Number.isSafeInteger(input.outlierSigma) || input.outlierSigma < MIN_P2P_OUTLIER_SIGMA || input.outlierSigma > MAX_P2P_OUTLIER_SIGMA) {
    throw new RangeError("outlierSigma must be an integer between 1 and 5")
  }
  await writeP2pWindowHours(settings, input.windowHours)
  await writeP2pSyncIntervalSeconds(settings, input.syncIntervalSeconds)
  await writeP2pOutlierSigma(settings, input.outlierSigma)
}

export function aggregateP2pWindowRange(
  points: readonly P2pHistoryPoint[],
): import("@/treasury/ports/p2p-quote").P2pPriceRange | null {
  let min: number | undefined
  let max: number | undefined
  let count = 0
  let sum = 0
  let outlierCount = 0
  let hasSigma = false
  const components: Array<{ n: number; avg: number; sigma: number }> = []
  for (const p of points) {
    const rateValues = [
      p.minEgpPerUsdtValue,
      p.maxEgpPerUsdtValue,
      p.avgEgpPerUsdtValue,
      p.egpPerUsdtValue,
    ].filter(isPositiveSafeInteger)
    const hasLegacy = rateValues.some((v) => v < 20000)
    const hasMilli = rateValues.some((v) => v >= 20000)
    if (hasLegacy && hasMilli) continue
    const scale = hasLegacy ? 10 : 1

    const minValue = isPositiveSafeInteger(p.minEgpPerUsdtValue) ? p.minEgpPerUsdtValue * scale : undefined
    const maxValue = isPositiveSafeInteger(p.maxEgpPerUsdtValue) ? p.maxEgpPerUsdtValue * scale : undefined
    const currentValue = isPositiveSafeInteger(p.egpPerUsdtValue) ? p.egpPerUsdtValue * scale : undefined
    if (minValue !== undefined) {
      min = min === undefined ? minValue : Math.min(min, minValue)
    }
    if (maxValue !== undefined) {
      max = max === undefined ? maxValue : Math.max(max, maxValue)
    }
    const c = isPositiveSafeInteger(p.offerCount) ? p.offerCount : 1
    const pointAvg = isPositiveSafeInteger(p.avgEgpPerUsdtValue)
      ? p.avgEgpPerUsdtValue * scale
      : (currentValue ?? p.egpPerUsdtValue)
    const s = isPositiveSafeInteger(p.priceSumValue) ? p.priceSumValue * scale : pointAvg * c
    count += c
    sum += s
    outlierCount += isNonNegativeSafeInteger(p.outlierCount) ? p.outlierCount : 0
    if (isNonNegativeSafeInteger(p.stdDevEgpPerUsdtValue)) hasSigma = true
    components.push({
      n: c,
      avg: pointAvg,
      sigma: isNonNegativeSafeInteger(p.stdDevEgpPerUsdtValue) ? p.stdDevEgpPerUsdtValue * scale : 0,
    })
  }

  if (min === undefined || max === undefined || count <= 0) {
    return null
  }
  const avg = Math.floor(sum / count + 0.5)
  const overallMean = sum / count
  let stdDevEgpPerUsdtValue: number | undefined
  if (hasSigma) {
    let varianceNum = 0
    for (const c of components) {
      varianceNum += c.n * (c.sigma * c.sigma + (c.avg - overallMean) * (c.avg - overallMean))
    }
    stdDevEgpPerUsdtValue = Math.floor(Math.sqrt(varianceNum / count) + 0.5)
  }
  return {
    minEgpPerUsdtValue: min,
    avgEgpPerUsdtValue: avg,
    maxEgpPerUsdtValue: max,
    adCount: count,
    priceSumValue: sum,
    outlierCount,
    ...(stdDevEgpPerUsdtValue !== undefined ? { stdDevEgpPerUsdtValue } : {}),
  }
}

function metadataNumber(metadata: unknown, key: string): number | undefined {
  if (typeof metadata !== "object" || metadata === null) return undefined
  const value = (metadata as Record<string, unknown>)[key]
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

export function p2pHistoryPointFromTrackingWindow(window: P2pTrackingWindow): P2pHistoryPoint {
  const day = window.windowStart.toISOString().slice(0, 10)
  const hour = window.windowStart.toISOString()
  const offerCountRaw = metadataNumber(window.metadata, "offerCount")
  const offerCount =
    typeof offerCountRaw === "number" && Number.isInteger(offerCountRaw) && offerCountRaw > 0
      ? offerCountRaw
      : typeof window.sampleWeight === "number" && Number.isInteger(window.sampleWeight) && window.sampleWeight > 0
        ? window.sampleWeight
        : undefined
  const priceSumRaw = metadataNumber(window.metadata, "priceSumValue")
  const priceSumValue =
    typeof priceSumRaw === "number" && Number.isInteger(priceSumRaw) && priceSumRaw > 0
      ? priceSumRaw
      : typeof offerCount === "number"
        ? window.avgValue * offerCount
        : undefined
  const stdDevRaw = metadataNumber(window.metadata, "stdDevEgpPerUsdtValue")
  const stdDevEgpPerUsdtValue =
    typeof stdDevRaw === "number" && Number.isInteger(stdDevRaw) && stdDevRaw >= 0 ? stdDevRaw : undefined
  const outlierRaw = metadataNumber(window.metadata, "outlierCount")
  const outlierCount =
    typeof outlierRaw === "number" && Number.isInteger(outlierRaw) && outlierRaw >= 0 ? outlierRaw : undefined

  return {
    day,
    hour,
    egpPerUsdtValue: window.currentValue,
    minEgpPerUsdtValue: window.minValue,
    avgEgpPerUsdtValue: window.avgValue,
    maxEgpPerUsdtValue: window.maxValue,
    ...(offerCount !== undefined ? { offerCount } : {}),
    ...(priceSumValue !== undefined ? { priceSumValue } : {}),
    ...(stdDevEgpPerUsdtValue !== undefined ? { stdDevEgpPerUsdtValue } : {}),
    ...(outlierCount !== undefined ? { outlierCount } : {}),
    lastObservedAt: hour,
  }
}

// Aliases
export const saveP2pSettings = writeP2pSettings
