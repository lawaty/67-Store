import {
  rollup,
  windowStart as domainWindowStart,
  type WindowPoint,
} from "@/tracking/domain/window"
import type {
  TrackingRepository,
  TrackingSeriesRecord,
  TrackingWindowRecord,
} from "@/tracking/ports/tracking-repository"

export type TrackingService = {
  getSeries(key: string): Promise<TrackingSeriesRecord | null>
  listSeries(): Promise<TrackingSeriesRecord[]>
  updateSeries(
    key: string,
    patch: { windowSeconds?: number; retentionSeconds?: number; enabled?: boolean },
  ): Promise<TrackingSeriesRecord>
  recordSample(input: {
    seriesKey: string
    subjectKey?: string
    at: Date
    value: number
    weight?: number
    metadata?: unknown
    minValue?: number
    maxValue?: number
    avgValue?: number
  }): Promise<TrackingWindowRecord>
  readWindows(input: {
    seriesKey: string
    subjectKey?: string
    from: Date
    to: Date
    displayWindowSeconds?: number
  }): Promise<WindowPoint[]>
  readSeriesWindows(input: { seriesKey: string; from: Date; to: Date }): Promise<TrackingWindowRecord[]>
  latestWindow(input: {
    seriesKey: string
    subjectKey?: string
  }): Promise<TrackingWindowRecord | null>
  prune(input: { seriesKey: string; before: Date }): Promise<number>
  pruneExpired(now: Date): Promise<number>
}

function toWindowPoint(record: TrackingWindowRecord): WindowPoint {
  return {
    windowStart: record.windowStart,
    windowSeconds: record.windowSeconds,
    stats: {
      minValue: record.minValue,
      maxValue: record.maxValue,
      avgValue: record.avgValue,
      currentValue: record.currentValue,
      sampleCount: record.sampleCount,
      sampleWeight: record.sampleWeight,
    },
    updatedAt: record.updatedAt,
  }
}

export function createTrackingService({
  repository,
}: {
  repository: TrackingRepository
}): TrackingService {
  return {
    getSeries: async (key) => repository.getSeries(key),
    listSeries: async () => repository.listSeries(),
    updateSeries: async (key, patch) => repository.updateSeries(key, patch),
    recordSample: async (input) => {
      const series = await repository.getSeries(input.seriesKey)
      if (series === null) {
        throw new Error(`Unknown tracking series: ${input.seriesKey}`)
      }
      // Disabled series reject writes explicitly so callers cannot silently lose samples.
      // Callers that need to tolerate disabled state should check getSeries/enabled first.
      if (!series.enabled) {
        throw new Error(`Tracking series is disabled: ${input.seriesKey}`)
      }
      const windowStart = domainWindowStart(input.at, series.windowSeconds)
      return repository.recordSample({
        seriesKey: input.seriesKey,
        subjectKey: input.subjectKey,
        windowStart,
        windowSeconds: series.windowSeconds,
        value: input.value,
        weight: input.weight ?? 1,
        metadata: input.metadata,
        minValue: input.minValue,
        maxValue: input.maxValue,
        avgValue: input.avgValue,
      })
    },
    readWindows: async (input) => {
      const records = await repository.listWindows({
        seriesKey: input.seriesKey,
        subjectKey: input.subjectKey,
        from: input.from,
        to: input.to,
      })
      let points = records.map(toWindowPoint)
      if (
        input.displayWindowSeconds !== undefined &&
        points.length > 0 &&
        input.displayWindowSeconds !== points[0]!.windowSeconds
      ) {
        points = rollup(points, input.displayWindowSeconds)
      }
      return points
    },
    readSeriesWindows: async (input) =>
      repository.listSeriesWindows({
        seriesKey: input.seriesKey,
        from: input.from,
        to: input.to,
      }),
    latestWindow: async (input) => repository.latestWindow(input),
    prune: async (input) => repository.prune(input),
    pruneExpired: async (now) => {
      const series = await repository.listSeries()
      let removed = 0
      for (const s of series) {
        removed += await repository.prune({
          seriesKey: s.key,
          before: new Date(now.getTime() - s.retentionSeconds * 1000),
        })
      }
      return removed
    },
  }
}
