/**
 * One-time importer from legacy P2P history JSON to the tracking table.
 */
import type { P2pHistoryPoint, pointTimestampMs as pointTimestampMsFn } from "./p2p-rate-settings"
import { pointTimestampMs } from "./p2p-rate-settings"
import type { TrackingService } from "@/tracking"

export type P2pHistoryImportResult = { imported: number; skipped: number }

function isLegacyImportPoint(point: P2pHistoryPoint): boolean {
  const max = Math.max(
    point.egpPerUsdtValue ?? 0,
    point.minEgpPerUsdtValue ?? 0,
    point.avgEgpPerUsdtValue ?? 0,
    point.maxEgpPerUsdtValue ?? 0,
  )
  return max > 0 && max < 20000
}

export function createP2pHistoryImport({
  points,
  tracking,
}: {
  points: readonly P2pHistoryPoint[]
  tracking: Pick<TrackingService, "recordSample">
}) {
  return async (): Promise<P2pHistoryImportResult> => {
    let imported = 0
    let skipped = 0

    for (const point of points) {
      let atMs: number
      try {
        atMs = pointTimestampMs(point)
      } catch {
        skipped += 1
        continue
      }
      if (typeof atMs !== "number" || Number.isNaN(atMs)) {
        skipped += 1
        continue
      }

      const scale = isLegacyImportPoint(point) ? 10 : 1
      const hasRange =
        typeof point.minEgpPerUsdtValue === "number" &&
        typeof point.avgEgpPerUsdtValue === "number" &&
        typeof point.maxEgpPerUsdtValue === "number"

      const value = point.egpPerUsdtValue * scale
      const metadata: Record<string, unknown> = {}
      if (point.offerCount !== undefined && point.offerCount !== null) {
        metadata.offerCount = point.offerCount
      }
      if (point.stdDevEgpPerUsdtValue !== undefined && point.stdDevEgpPerUsdtValue !== null) {
        metadata.stdDevEgpPerUsdtValue = point.stdDevEgpPerUsdtValue * scale
      }
      if (point.outlierCount !== undefined && point.outlierCount !== null) {
        metadata.outlierCount = point.outlierCount
      }
      if (point.priceSumValue !== undefined && point.priceSumValue !== null) {
        metadata.priceSumValue = point.priceSumValue * scale
      }

      try {
        if (hasRange) {
          await tracking.recordSample({
            seriesKey: "p2p:usdt",
            at: new Date(atMs),
            value,
            minValue: point.minEgpPerUsdtValue! * scale,
            maxValue: point.maxEgpPerUsdtValue! * scale,
            avgValue: point.avgEgpPerUsdtValue! * scale,
            weight: Math.max(1, point.offerCount ?? 1),
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
          })
        } else {
          await tracking.recordSample({
            seriesKey: "p2p:usdt",
            at: new Date(atMs),
            value,
            weight: 1,
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
          })
        }
        imported += 1
      } catch {
        skipped += 1
        continue
      }
    }

    return { imported, skipped }
  }
}

export { pointTimestampMs }
