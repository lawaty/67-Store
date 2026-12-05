import { SettingsRepository } from "@/shared/settings-repository"
import { P2pFetchStats } from "@/treasury/ports/p2p-quote"
import { cairoDayKey } from "./p2p-day"
import { readP2pSyncIntervalSeconds } from "./p2p-rate-settings"

export const P2P_RATE_TODAY_KEY = "rate:usdt:p2p:today"

/** Rate/sum/sigma fields are milli-EGP per USDT (compat *Value names). sumSquaresValue is milli^2. */
export type P2pTodaySnapshot = {
  day: string // Africa/Cairo YYYY-MM-DD
  minEgpPerUsdtValue: number
  maxEgpPerUsdtValue: number
  avgEgpPerUsdtValue: number
  currentEgpPerUsdtValue: number | null
  offerCount: number
  priceSumValue: number
  sumSquaresValue: number
  stdDevEgpPerUsdtValue: number
  outlierCount: number
  updatedAt: string
}

export type P2pTodayFetch = {
  fetchedAt: string
  currentEgpPerUsdtValue: number | null
  allEligibleStats: P2pFetchStats
}

function snapshotFromFetch(day: string, fetch: P2pTodayFetch): P2pTodaySnapshot {
  const s = fetch.allEligibleStats
  return {
    day,
    minEgpPerUsdtValue: s.minEgpPerUsdtValue,
    maxEgpPerUsdtValue: s.maxEgpPerUsdtValue,
    avgEgpPerUsdtValue: s.avgEgpPerUsdtValue,
    currentEgpPerUsdtValue: fetch.currentEgpPerUsdtValue,
    offerCount: s.offerCount,
    priceSumValue: s.priceSumValue,
    sumSquaresValue: s.sumSquaresValue,
    stdDevEgpPerUsdtValue: s.stdDevEgpPerUsdtValue,
    outlierCount: s.outlierCount,
    updatedAt: fetch.fetchedAt,
  }
}

export function mergeP2pTodaySnapshot(
  previous: P2pTodaySnapshot | null,
  fetch: P2pTodayFetch,
): P2pTodaySnapshot {
  const day = cairoDayKey(fetch.fetchedAt)
  if (previous === null || previous.day !== day) {
    return snapshotFromFetch(day, fetch)
  }

  const s = fetch.allEligibleStats
  const offerCount = previous.offerCount + s.offerCount
  const priceSumValue = previous.priceSumValue + s.priceSumValue
  const sumSquaresValue = previous.sumSquaresValue + s.sumSquaresValue
  const min = Math.min(previous.minEgpPerUsdtValue, s.minEgpPerUsdtValue)
  const max = Math.max(previous.maxEgpPerUsdtValue, s.maxEgpPerUsdtValue)
  const avg = Math.floor(priceSumValue / offerCount + 0.5)
  const variance = Math.max(0, sumSquaresValue / offerCount - (priceSumValue / offerCount) ** 2)
  const stdDev = Math.floor(Math.sqrt(variance) + 0.5)
  const outlierCount = previous.outlierCount + s.outlierCount

  return {
    day,
    minEgpPerUsdtValue: min,
    maxEgpPerUsdtValue: max,
    avgEgpPerUsdtValue: avg,
    currentEgpPerUsdtValue: fetch.currentEgpPerUsdtValue,
    offerCount,
    priceSumValue,
    sumSquaresValue,
    stdDevEgpPerUsdtValue: stdDev,
    outlierCount,
    updatedAt: fetch.fetchedAt,
  }
}

function isFiniteNumber(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n)
}

function isValidDayString(day: unknown): day is string {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)
}

function isLegacyTodaySnapshot(obj: Record<string, unknown>): boolean {
  const max = Math.max(
    isFiniteNumber(obj.minEgpPerUsdtValue) ? obj.minEgpPerUsdtValue : 0,
    isFiniteNumber(obj.avgEgpPerUsdtValue) ? obj.avgEgpPerUsdtValue : 0,
    isFiniteNumber(obj.maxEgpPerUsdtValue) ? obj.maxEgpPerUsdtValue : 0,
    isFiniteNumber(obj.currentEgpPerUsdtValue) ? (obj.currentEgpPerUsdtValue as number) : 0,
  )
  return max > 0 && max < 20_000
}

export async function readP2pTodaySnapshot(
  settings: SettingsRepository,
  nowIso: string,
): Promise<{ snapshot: P2pTodaySnapshot; stale: boolean } | null> {
  const raw = await settings.get(P2P_RATE_TODAY_KEY)
  if (raw === null) return null
  if (typeof raw !== "string") return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== "object" || parsed === null) return null
  const obj = parsed as Record<string, unknown>

  if (!isValidDayString(obj.day)) return null
  if (typeof obj.updatedAt !== "string" || Number.isNaN(Date.parse(obj.updatedAt))) return null
  if (
    !isFiniteNumber(obj.minEgpPerUsdtValue) ||
    !isFiniteNumber(obj.maxEgpPerUsdtValue) ||
    !isFiniteNumber(obj.avgEgpPerUsdtValue) ||
    !isFiniteNumber(obj.offerCount) ||
    !isFiniteNumber(obj.priceSumValue) ||
    !isFiniteNumber(obj.sumSquaresValue) ||
    !isFiniteNumber(obj.stdDevEgpPerUsdtValue) ||
    !isFiniteNumber(obj.outlierCount)
  ) {
    return null
  }
  if (!(obj.currentEgpPerUsdtValue === null || isFiniteNumber(obj.currentEgpPerUsdtValue))) {
    return null
  }

  const legacy = isLegacyTodaySnapshot(obj)
  const scale = legacy ? 10 : 1
  const snapshot: P2pTodaySnapshot = {
    day: obj.day,
    minEgpPerUsdtValue: obj.minEgpPerUsdtValue * scale,
    maxEgpPerUsdtValue: obj.maxEgpPerUsdtValue * scale,
    avgEgpPerUsdtValue: obj.avgEgpPerUsdtValue * scale,
    currentEgpPerUsdtValue: obj.currentEgpPerUsdtValue === null ? null : obj.currentEgpPerUsdtValue * scale,
    offerCount: obj.offerCount,
    priceSumValue: obj.priceSumValue * scale,
    sumSquaresValue: obj.sumSquaresValue * scale * scale,
    stdDevEgpPerUsdtValue: obj.stdDevEgpPerUsdtValue * scale,
    outlierCount: obj.outlierCount,
    updatedAt: obj.updatedAt,
  }

  const ageMs = Date.parse(nowIso) - Date.parse(snapshot.updatedAt)
  const stale =
    snapshot.day !== cairoDayKey(nowIso) ||
    !Number.isFinite(ageMs) ||
    ageMs > (await readP2pSyncIntervalSeconds(settings)) * 1000 * 2

  return { snapshot, stale }
}

export async function writeP2pTodaySnapshot(
  settings: SettingsRepository,
  snapshot: P2pTodaySnapshot,
): Promise<void> {
  await settings.set(P2P_RATE_TODAY_KEY, JSON.stringify(snapshot))
}
