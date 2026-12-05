import { Prisma, type PrismaClient } from "@prisma/client"
import {
  recordRange,
  recordSample as recordSampleStats,
  type ListSeriesWindowsInput,
  type ListWindowsInput,
  type RecordSampleInput,
  type TrackingRepository,
  type TrackingSeriesRecord,
  type TrackingWindowRecord,
} from "@/tracking"

function toSeriesRecord(row: {
  key: string
  kind: string
  windowSeconds: number
  retentionSeconds: number
  enabled: boolean
}): TrackingSeriesRecord {
  return {
    key: row.key,
    kind: row.kind,
    windowSeconds: row.windowSeconds,
    retentionSeconds: row.retentionSeconds,
    enabled: row.enabled,
  }
}

function toWindowRecord(row: {
  seriesKey: string
  subjectKey: string
  windowStart: Date
  windowSeconds: number
  minValue: number
  maxValue: number
  avgValue: number
  currentValue: number
  sampleCount: number
  sampleWeight: number
  metadata: Prisma.JsonValue | null
  updatedAt: Date
}): TrackingWindowRecord {
  return {
    seriesKey: row.seriesKey,
    subjectKey: row.subjectKey,
    windowStart: row.windowStart,
    windowSeconds: row.windowSeconds,
    minValue: row.minValue,
    maxValue: row.maxValue,
    avgValue: row.avgValue,
    currentValue: row.currentValue,
    sampleCount: row.sampleCount,
    sampleWeight: row.sampleWeight,
    metadata: row.metadata ?? null,
    updatedAt: row.updatedAt,
  }
}

export function createPrismaTrackingRepository(db: PrismaClient): TrackingRepository {
  return {
    getSeries: async (key) => {
      const row = await db.trackingSeries.findUnique({ where: { key } })
      if (row === null) return null
      return toSeriesRecord(row)
    },
    listSeries: async () => {
      const rows = await db.trackingSeries.findMany({ orderBy: { key: "asc" } })
      return rows.map(toSeriesRecord)
    },
    updateSeries: async (key, patch) => {
      const row = await db.trackingSeries.update({
        where: { key },
        data: {
          ...(patch.windowSeconds !== undefined ? { windowSeconds: patch.windowSeconds } : {}),
          ...(patch.retentionSeconds !== undefined ? { retentionSeconds: patch.retentionSeconds } : {}),
          ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
        },
      })
      return toSeriesRecord(row)
    },
    recordSample: async (input: RecordSampleInput) => {
      const subjectKey = input.subjectKey ?? ""
      const weight = input.weight ?? 1
      return db.$transaction(async (tx) => {
        const findExisting = () =>
          tx.trackingWindow.findFirst({
            where: {
              seriesKey: input.seriesKey,
              subjectKey,
              windowStart: input.windowStart,
              windowSeconds: input.windowSeconds,
            },
          })
        const existing = await findExisting()
        const previousFrom = (row: NonNullable<typeof existing>) => ({
          minValue: row.minValue,
          maxValue: row.maxValue,
          avgValue: row.avgValue,
          currentValue: row.currentValue,
          sampleCount: row.sampleCount,
          sampleWeight: row.sampleWeight,
        })
        const buildData = (
          previous: ReturnType<typeof previousFrom> | null,
          previousMetadata: Prisma.JsonValue | null,
        ) => {
          const stats =
            input.minValue !== undefined &&
            input.maxValue !== undefined &&
            input.avgValue !== undefined
              ? recordRange(previous, {
                  minValue: input.minValue,
                  maxValue: input.maxValue,
                  avgValue: input.avgValue,
                  currentValue: input.value,
                  weight,
                })
              : recordSampleStats(previous, input.value, weight)
          return {
            minValue: stats.minValue,
            maxValue: stats.maxValue,
            avgValue: stats.avgValue,
            currentValue: stats.currentValue,
            sampleCount: stats.sampleCount,
            sampleWeight: stats.sampleWeight,
            metadata: (input.metadata ?? previousMetadata ?? null) as
              | Prisma.InputJsonValue
              | Prisma.NullableJsonNullValueInput,
          }
        }
        if (existing === null) {
          try {
            const created = await tx.trackingWindow.create({
              data: {
                seriesKey: input.seriesKey,
                subjectKey,
                windowStart: input.windowStart,
                windowSeconds: input.windowSeconds,
                ...buildData(null, null),
              },
            })
            return toWindowRecord(created)
          } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
              const current = await findExisting()
              if (current !== null) {
                const updated = await tx.trackingWindow.update({
                  where: { id: current.id },
                  data: buildData(previousFrom(current), current.metadata),
                })
                return toWindowRecord(updated)
              }
            }
            throw error
          }
        }
        const updated = await tx.trackingWindow.update({
          where: { id: existing.id },
          data: buildData(previousFrom(existing), existing.metadata),
        })
        return toWindowRecord(updated)
      })
    },
    listWindows: async (input: ListWindowsInput) => {
      const subjectKey = input.subjectKey ?? ""
      const rows = await db.trackingWindow.findMany({
        where: {
          seriesKey: input.seriesKey,
          subjectKey,
          windowStart: { gte: input.from, lte: input.to },
        },
        orderBy: { windowStart: "asc" },
      })
      return rows.map(toWindowRecord)
    },
    listSeriesWindows: async (input: ListSeriesWindowsInput) => {
      const rows = await db.trackingWindow.findMany({
        where: {
          seriesKey: input.seriesKey,
          windowStart: { gte: input.from, lte: input.to },
        },
        orderBy: [{ subjectKey: "asc" }, { windowStart: "asc" }],
      })
      return rows.map(toWindowRecord)
    },
    latestWindow: async ({ seriesKey, subjectKey }) => {
      const row = await db.trackingWindow.findFirst({
        where: { seriesKey, subjectKey: subjectKey ?? "" },
        orderBy: { windowStart: "desc" },
      })
      if (row === null) return null
      return toWindowRecord(row)
    },
    prune: async ({ seriesKey, before }) => {
      const result = await db.trackingWindow.deleteMany({
        where: { seriesKey, windowStart: { lt: before } },
      })
      return result.count
    },
  }
}
