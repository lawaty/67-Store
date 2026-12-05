import { describe, expect, it } from "vitest"
import { createTrackingService } from "./tracking-service"
import type {
  ListSeriesWindowsInput,
  ListWindowsInput,
  RecordSampleInput,
  TrackingRepository,
  TrackingSeriesRecord,
  TrackingWindowRecord,
} from "../ports/tracking-repository"

function keyOf(seriesKey: string, subjectKey: string, windowStart: Date, windowSeconds: number): string {
  return `${seriesKey}|${subjectKey}|${windowStart.toISOString()}|${windowSeconds}`
}

function createFakeTrackingRepository(opts?: {
  series?: Record<string, TrackingSeriesRecord>
}): TrackingRepository & { windows: Map<string, TrackingWindowRecord>; samples: RecordSampleInput[] } {
  const seriesByKey = new Map(Object.entries(opts?.series ?? {}))
  const windows = new Map<string, TrackingWindowRecord>()
  const samples: RecordSampleInput[] = []
  return {
    windows,
    samples,
    getSeries: async (key) => seriesByKey.get(key) ?? null,
    listSeries: async () => Array.from(seriesByKey.values()).sort((a, b) => a.key.localeCompare(b.key)),
    updateSeries: async (key, patch) => {
      const existing = seriesByKey.get(key)
      if (!existing) throw new Error(`Unknown tracking series: ${key}`)
      const next = { ...existing, ...patch }
      seriesByKey.set(key, next)
      return next
    },
    recordSample: async (input) => {
      samples.push(input)
      const subjectKey = input.subjectKey ?? ""
      const k = keyOf(input.seriesKey, subjectKey, input.windowStart, input.windowSeconds)
      const existing = windows.get(k)
      const weight = input.weight ?? 1
      const isRange =
        input.minValue !== undefined &&
        input.maxValue !== undefined &&
        input.avgValue !== undefined
      let next: TrackingWindowRecord
      if (!existing) {
        next = {
          seriesKey: input.seriesKey,
          subjectKey,
          windowStart: input.windowStart,
          windowSeconds: input.windowSeconds,
          minValue: isRange ? input.minValue! : input.value,
          maxValue: isRange ? input.maxValue! : input.value,
          avgValue: isRange ? input.avgValue! : input.value,
          currentValue: input.value,
          sampleCount: 1,
          sampleWeight: weight,
          metadata: input.metadata ?? null,
          updatedAt: new Date(),
        }
      } else {
        const totalWeight = existing.sampleWeight + weight
        const obsMin = isRange ? input.minValue! : input.value
        const obsMax = isRange ? input.maxValue! : input.value
        const obsAvg = isRange ? input.avgValue! : input.value
        const avgValue = Math.round(
          (existing.avgValue * existing.sampleWeight + obsAvg * weight) / totalWeight,
        )
        next = {
          ...existing,
          minValue: Math.min(existing.minValue, obsMin),
          maxValue: Math.max(existing.maxValue, obsMax),
          avgValue,
          currentValue: input.value,
          sampleCount: existing.sampleCount + 1,
          sampleWeight: totalWeight,
          metadata: input.metadata ?? existing.metadata,
          updatedAt: new Date(),
        }
      }
      windows.set(k, next)
      return next
    },
    listWindows: async (input: ListWindowsInput) => {
      const subjectKey = input.subjectKey ?? ""
      return Array.from(windows.values())
        .filter(
          (w) =>
            w.seriesKey === input.seriesKey &&
            w.subjectKey === subjectKey &&
            w.windowStart >= input.from &&
            w.windowStart <= input.to,
        )
        .sort((a, b) => a.windowStart.getTime() - b.windowStart.getTime())
    },
    listSeriesWindows: async (input: ListSeriesWindowsInput) =>
      Array.from(windows.values())
        .filter(
          (w) =>
            w.seriesKey === input.seriesKey &&
            w.windowStart >= input.from &&
            w.windowStart <= input.to,
        )
        .sort((a, b) => {
          if (a.subjectKey !== b.subjectKey) return a.subjectKey.localeCompare(b.subjectKey)
          return a.windowStart.getTime() - b.windowStart.getTime()
        }),
    latestWindow: async ({ seriesKey, subjectKey }) => {
      const sk = subjectKey ?? ""
      const rows = Array.from(windows.values())
        .filter((w) => w.seriesKey === seriesKey && w.subjectKey === sk)
        .sort((a, b) => b.windowStart.getTime() - a.windowStart.getTime())
      return rows[0] ?? null
    },
    prune: async ({ seriesKey, before }) => {
      let count = 0
      for (const [k, w] of windows.entries()) {
        if (w.seriesKey === seriesKey && w.windowStart < before) {
          windows.delete(k)
          count++
        }
      }
      return count
    },
  }
}

const SIX_HOURS = 6 * 60 * 60

describe("createTrackingService", () => {
  it("records into the correct 6h window and defaults weight 1", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        s1: {
          key: "s1",
          kind: "gauge",
          windowSeconds: SIX_HOURS,
          retentionSeconds: 86400,
          enabled: true,
        },
      },
    })
    const service = createTrackingService({ repository: repo })

    const res = await service.recordSample({
      seriesKey: "s1",
      at: new Date("2026-01-01T07:30:00.000Z"),
      value: 1200,
    })

    expect(res.windowStart.toISOString()).toBe("2026-01-01T06:00:00.000Z")
    expect(res.windowSeconds).toBe(SIX_HOURS)
    expect(repo.samples).toHaveLength(1)
    expect(repo.samples[0]).toMatchObject({
      seriesKey: "s1",
      subjectKey: undefined,
      windowSeconds: SIX_HOURS,
      value: 1200,
      weight: 1,
    })
  })

  it("prunes windows before the cutoff", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        s1: {
          key: "s1",
          kind: "gauge",
          windowSeconds: SIX_HOURS,
          retentionSeconds: 86400,
          enabled: true,
        },
      },
    })
    const service = createTrackingService({ repository: repo })
    await service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T01:00:00Z"), value: 100 })

    await expect(
      service.prune({ seriesKey: "s1", before: new Date("2026-01-01T02:00:00Z") }),
    ).resolves.toBe(1)
    expect(repo.windows.size).toBe(0)
  })

  it("prunes every series by its own retention", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        keep: { key: "keep", kind: "gauge", windowSeconds: SIX_HOURS, retentionSeconds: 7 * 86400, enabled: true },
        drop: { key: "drop", kind: "gauge", windowSeconds: SIX_HOURS, retentionSeconds: 3600, enabled: true },
      },
    })
    const service = createTrackingService({ repository: repo })
    await service.recordSample({ seriesKey: "keep", at: new Date("2026-01-01T01:00:00Z"), value: 100 })
    await service.recordSample({ seriesKey: "drop", at: new Date("2026-01-01T01:00:00Z"), value: 100 })

    const removed = await service.pruneExpired(new Date("2026-01-02T01:00:00Z"))
    expect(removed).toBe(1)
    expect(repo.windows.size).toBe(1)
  })

  it("reads and maps windows", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        s1: {
          key: "s1",
          kind: "gauge",
          windowSeconds: SIX_HOURS,
          retentionSeconds: 86400,
          enabled: true,
        },
      },
    })
    const service = createTrackingService({ repository: repo })
    await service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T01:00:00Z"), value: 100 })
    await service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T02:00:00Z"), value: 300 })

    const points = await service.readWindows({
      seriesKey: "s1",
      from: new Date("2026-01-01T00:00:00Z"),
      to: new Date("2026-01-01T23:59:59Z"),
    })

    expect(points).toHaveLength(1)
    expect(points[0]).toMatchObject({
      windowStart: new Date("2026-01-01T00:00:00.000Z"),
      windowSeconds: SIX_HOURS,
      stats: { minValue: 100, maxValue: 300, currentValue: 300, sampleCount: 2, sampleWeight: 2 },
    })
    expect(points[0].stats.avgValue).toBe(200)
  })

  it("rolls 1h windows up to 3h when asked", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        s1: {
          key: "s1",
          kind: "gauge",
          windowSeconds: 3600,
          retentionSeconds: 86400,
          enabled: true,
        },
      },
    })
    const service = createTrackingService({ repository: repo })
    await service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T00:10:00Z"), value: 100 })
    await service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T01:10:00Z"), value: 300 })
    await service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T03:10:00Z"), value: 500 })

    const points = await service.readWindows({
      seriesKey: "s1",
      from: new Date("2026-01-01T00:00:00Z"),
      to: new Date("2026-01-01T23:59:59Z"),
      displayWindowSeconds: 3 * 3600,
    })

    expect(points).toHaveLength(2)
    expect(points[0]).toMatchObject({
      windowStart: new Date("2026-01-01T00:00:00.000Z"),
      windowSeconds: 10800,
      stats: { minValue: 100, maxValue: 300, currentValue: 300, sampleCount: 2, sampleWeight: 2, avgValue: 200 },
    })
    expect(points[1]).toMatchObject({
      windowStart: new Date("2026-01-01T03:00:00.000Z"),
      windowSeconds: 10800,
      stats: { minValue: 500, maxValue: 500, currentValue: 500, sampleCount: 1, sampleWeight: 1, avgValue: 500 },
    })
  })

  it("throws for unknown series", async () => {
    const repo = createFakeTrackingRepository()
    const service = createTrackingService({ repository: repo })
    await expect(
      service.recordSample({ seriesKey: "missing", at: new Date("2026-01-01T00:00:00Z"), value: 1 }),
    ).rejects.toThrow("Unknown tracking series: missing")
  })

  it("throws for disabled series", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        s1: {
          key: "s1",
          kind: "gauge",
          windowSeconds: SIX_HOURS,
          retentionSeconds: 86400,
          enabled: false,
        },
      },
    })
    const service = createTrackingService({ repository: repo })
    await expect(
      service.recordSample({ seriesKey: "s1", at: new Date("2026-01-01T00:00:00Z"), value: 1 }),
    ).rejects.toThrow("Tracking series is disabled: s1")
  })

  it("records and merges a range observation, single-value path unchanged", async () => {
    const repo = createFakeTrackingRepository({
      series: {
        s1: {
          key: "s1",
          kind: "gauge",
          windowSeconds: SIX_HOURS,
          retentionSeconds: 86400,
          enabled: true,
        },
      },
    })
    const service = createTrackingService({ repository: repo })

    const first = await service.recordSample({
      seriesKey: "s1",
      at: new Date("2026-01-01T07:30:00.000Z"),
      value: 250, // current
      minValue: 100,
      maxValue: 300,
      avgValue: 200,
      weight: 2,
    })
    expect(first).toMatchObject({
      minValue: 100, maxValue: 300, avgValue: 200, currentValue: 250, sampleCount: 1, sampleWeight: 2,
    })
    expect(repo.samples[0]).toMatchObject({
      value: 250, minValue: 100, maxValue: 300, avgValue: 200, weight: 2,
    })

    const merged = await service.recordSample({
      seriesKey: "s1",
      at: new Date("2026-01-01T08:00:00.000Z"),
      value: 450,
      minValue: 50,
      maxValue: 500,
      avgValue: 400,
      weight: 4,
    })
    expect(merged).toMatchObject({
      minValue: 50, maxValue: 500, currentValue: 450, sampleCount: 2, sampleWeight: 6,
    })
    // (200*2 + 400*4) / 6 = 333
    expect(merged.avgValue).toBe(333)

    // single-value path still works (same window)
    const single = await service.recordSample({
      seriesKey: "s1",
      at: new Date("2026-01-01T09:00:00.000Z"),
      value: 10,
    })
    expect(single.minValue).toBe(10)
    expect(single.maxValue).toBe(500)
    expect(single.currentValue).toBe(10)
    expect(single.sampleCount).toBe(3)
    expect(single.sampleWeight).toBe(7)
  })
})
