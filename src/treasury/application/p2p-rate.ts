/**
 * Resolves the USDT/EGP P2P rate: a fresh provider quote wins, otherwise the
 * manual setting, otherwise the last known value. Fresh quotes are recorded to
 * tracking best-effort.
 */
import { SettingsRepository } from "@/shared/settings-repository"
import { DEFAULT_P2P_OUTLIER_SIGMA } from "@/shared/p2p-settings"
import { readP2pLastKnown, readP2pManualOverride, readP2pOutlierSigma, writeP2pLastKnown, readP2pSyncIntervalSeconds, DEFAULT_P2P_SYNC_INTERVAL_SECONDS, MIN_P2P_SYNC_INTERVAL_SECONDS } from "@/treasury/application/p2p-rate-settings"
import { mergeP2pTodaySnapshot, readP2pTodaySnapshot, writeP2pTodaySnapshot } from "@/treasury/application/p2p-today"
import { P2pQuoteProvider, P2pQuote, P2pPriceRange, P2pRate, P2pRateSource, P2pRateError } from "@/treasury/ports/p2p-quote"
import type { TrackingService } from "@/tracking"

export { P2pRateError }
export type { P2pQuoteProvider, P2pQuote, P2pPriceRange, P2pRate, P2pRateSource }

export type P2pLatestRate = {
  /** Value-EGP per 1 USDT. */
  readonly egpPerUsdtValue: number
  readonly fetchedAt: string
  readonly stale: boolean
}

export async function readP2pLatestRate(
  settings: SettingsRepository,
  nowIso: string,
): Promise<P2pLatestRate | null> {
  const lastKnown = await readP2pLastKnown(settings)
  if (lastKnown === null) return null
  const syncIntervalSeconds = await readP2pSyncIntervalSeconds(settings)
  const ageMs = Date.parse(nowIso) - Date.parse(lastKnown.at)
  const stale = !Number.isFinite(ageMs) || ageMs > syncIntervalSeconds * 1000 * 2
  return { egpPerUsdtValue: lastKnown.value, fetchedAt: lastKnown.at, stale }
}

export function createP2pRateReader(deps: {
  provider: P2pQuoteProvider
  settings: SettingsRepository
  tracking: Pick<TrackingService, "recordSample">
  now: () => string
  ttlMs?: number
}): { read(): Promise<P2pRate | null> } {
  let cache: { quote: P2pQuote; atMs: number; sigma: number } | null = null

  return {
    async read(): Promise<P2pRate | null> {
      const nowIso = deps.now()
      const nowMs = Date.parse(nowIso)

      let sigma: number
      try {
        sigma = await readP2pOutlierSigma(deps.settings)
      } catch {
        sigma = DEFAULT_P2P_OUTLIER_SIGMA
      }

      let ttlMs: number
      if (deps.ttlMs !== undefined) {
        ttlMs = deps.ttlMs
      } else {
        try {
          ttlMs = (await readP2pSyncIntervalSeconds(deps.settings)) * 1000
        } catch {
          ttlMs = DEFAULT_P2P_SYNC_INTERVAL_SECONDS * 1000
        }
      }
      if (!Number.isFinite(ttlMs) || ttlMs < MIN_P2P_SYNC_INTERVAL_SECONDS * 1000) {
        ttlMs = MIN_P2P_SYNC_INTERVAL_SECONDS * 1000
      }

      if (cache !== null) {
        if (Number.isFinite(nowMs) && nowMs - cache.atMs < ttlMs && cache.sigma === sigma) {
          return {
            egpPerUsdtValue: cache.quote.currentEgpPerUsdtValue ?? cache.quote.egpPerUsdtValue,
            fetchedAt: cache.quote.fetchedAt,
            source: "binance-p2p",
            stale: false,
            bankTransferEgpPerUsdtValue: cache.quote.bankTransferEgpPerUsdtValue ?? null,
            vodafoneEgpPerUsdtValue: cache.quote.vodafoneEgpPerUsdtValue ?? null,
            range: cache.quote.range ?? null,
          }
        }
      }

      try {
        const quote = await deps.provider.readQuote({ outlierSigma: sigma })
        const atMs = Date.parse(deps.now())
        cache = { quote, atMs: Number.isFinite(atMs) ? atMs : nowMs, sigma }
        const egpPerUsdtValue = quote.currentEgpPerUsdtValue ?? quote.egpPerUsdtValue
        try {
          await writeP2pLastKnown(deps.settings, egpPerUsdtValue, quote.fetchedAt)
        } catch {
          // best-effort persist must not fail the read
        }
        if (quote.allEligibleStats != null) {
          try {
            const previous = await readP2pTodaySnapshot(deps.settings, quote.fetchedAt)
            const snapshot = mergeP2pTodaySnapshot(previous?.snapshot ?? null, {
              fetchedAt: quote.fetchedAt,
              currentEgpPerUsdtValue: quote.currentEgpPerUsdtValue ?? null,
              allEligibleStats: quote.allEligibleStats,
            })
            await writeP2pTodaySnapshot(deps.settings, snapshot)
          } catch {
            // best-effort persist must not fail the read
          }
        }
        try {
          const historyStats = quote.allEligibleStats ?? (quote.range ? {
            minEgpPerUsdtValue: quote.range.minEgpPerUsdtValue,
            avgEgpPerUsdtValue: quote.range.avgEgpPerUsdtValue,
            maxEgpPerUsdtValue: quote.range.maxEgpPerUsdtValue,
            offerCount: quote.range.adCount,
            priceSumValue: quote.range.priceSumValue,
            stdDevEgpPerUsdtValue: quote.range.stdDevEgpPerUsdtValue,
            outlierCount: quote.range.outlierCount,
          } : null)
          const trackingNowIso = deps.now()
          const fetchedAtMs = Date.parse(quote.fetchedAt)
          const at = Number.isNaN(fetchedAtMs) ? new Date(trackingNowIso) : new Date(fetchedAtMs)
          const weight =
            historyStats && typeof historyStats.offerCount === "number" && Number.isFinite(historyStats.offerCount)
              ? Math.max(1, Math.floor(historyStats.offerCount))
              : 1
          const metadataEntries = Object.entries({
            offerCount: historyStats?.offerCount,
            stdDevEgpPerUsdtValue: historyStats?.stdDevEgpPerUsdtValue,
            outlierCount: historyStats?.outlierCount,
            priceSumValue: historyStats?.priceSumValue,
          }).filter(([, value]) => value !== undefined && value !== null)
          const metadata = metadataEntries.length > 0 ? Object.fromEntries(metadataEntries) : undefined
          await deps.tracking.recordSample({
            seriesKey: "p2p:usdt",
            at,
            value: egpPerUsdtValue,
            ...(historyStats
              ? {
                  minValue: historyStats.minEgpPerUsdtValue,
                  maxValue: historyStats.maxEgpPerUsdtValue,
                  avgValue: historyStats.avgEgpPerUsdtValue,
                  weight,
                }
              : { weight: 1 }),
            ...(metadata ? { metadata } : {}),
          })
        } catch {
          // best-effort tracking must not fail the read
        }
        return {
          egpPerUsdtValue,
          fetchedAt: quote.fetchedAt,
          source: "binance-p2p",
          stale: false,
          bankTransferEgpPerUsdtValue: quote.bankTransferEgpPerUsdtValue ?? null,
          vodafoneEgpPerUsdtValue: quote.vodafoneEgpPerUsdtValue ?? null,
          range: quote.range ?? null,
        }
      } catch {
        if (cache !== null) {
          return {
            egpPerUsdtValue: cache.quote.currentEgpPerUsdtValue ?? cache.quote.egpPerUsdtValue,
            fetchedAt: cache.quote.fetchedAt,
            source: "binance-p2p",
            stale: true,
            bankTransferEgpPerUsdtValue: cache.quote.bankTransferEgpPerUsdtValue ?? null,
            vodafoneEgpPerUsdtValue: cache.quote.vodafoneEgpPerUsdtValue ?? null,
            range: cache.quote.range ?? null,
          }
        }
        const manual = await readP2pManualOverride(deps.settings)
        if (manual !== null) {
          return {
            egpPerUsdtValue: manual,
            fetchedAt: null,
            source: "settings:manual",
            stale: true,
            bankTransferEgpPerUsdtValue: null,
            vodafoneEgpPerUsdtValue: null,
            range: null,
          }
        }
        const lastKnown = await readP2pLastKnown(deps.settings)
        if (lastKnown !== null) {
          return {
            egpPerUsdtValue: lastKnown.value,
            fetchedAt: lastKnown.at,
            source: "settings:last-known",
            stale: true,
            bankTransferEgpPerUsdtValue: null,
            vodafoneEgpPerUsdtValue: null,
            range: null,
          }
        }
        return null
      }
    },
  }
}