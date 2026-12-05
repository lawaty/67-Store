import { Prisma, type PrismaClient } from "@prisma/client"
import type {
  WorkerLogRecord,
  WorkerRecord,
  WorkerRepository,
  WorkerRunRecord,
  WorkerUpdate,
} from "@/workers"

function toWorkerRecord(row: {
  key: string
  label: string
  intervalSeconds: number
  enabled: boolean
  config: Prisma.JsonValue | null
  lastRunAt: Date | null
  lastStatus: string | null
  lastDurationMs: number | null
  lastError: string | null
  nextRunAt: Date | null
}): WorkerRecord {
  return {
    key: row.key,
    label: row.label,
    intervalSeconds: row.intervalSeconds,
    enabled: row.enabled,
    config: row.config ?? null,
    lastRunAt: row.lastRunAt,
    lastStatus: row.lastStatus,
    lastDurationMs: row.lastDurationMs,
    lastError: row.lastError,
    nextRunAt: row.nextRunAt,
  }
}

function toRunRecord(row: {
  id: string
  workerKey: string
  startedAt: Date
  finishedAt: Date | null
  status: string
  durationMs: number | null
  summary: Prisma.JsonValue | null
  error: string | null
}): WorkerRunRecord {
  return {
    id: row.id,
    workerKey: row.workerKey,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    status: row.status,
    durationMs: row.durationMs,
    summary: row.summary ?? null,
    error: row.error,
  }
}

function toLogRecord(row: {
  id: string
  runId: string
  at: Date
  level: string
  message: string
  context: Prisma.JsonValue | null
}): WorkerLogRecord {
  return {
    id: row.id,
    runId: row.runId,
    at: row.at,
    level: row.level,
    message: row.message,
    context: row.context ?? null,
  }
}

export function createPrismaWorkerRepository(db: PrismaClient): WorkerRepository {
  return {
    list: async () => {
      const rows = await db.worker.findMany({ orderBy: { key: "asc" } })
      return rows.map(toWorkerRecord)
    },
    listDue: async (now) => {
      const rows = await db.worker.findMany({
        where: {
          enabled: true,
          OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
        },
        orderBy: { key: "asc" },
      })
      return rows.map(toWorkerRecord)
    },
    get: async (key) => {
      const row = await db.worker.findUnique({ where: { key } })
      return row === null ? null : toWorkerRecord(row)
    },
    update: async (key, patch: WorkerUpdate) => {
      await db.worker.update({
        where: { key },
        data: {
          ...(patch.intervalSeconds !== undefined ? { intervalSeconds: patch.intervalSeconds } : {}),
          ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
          ...(patch.config !== undefined
            ? { config: patch.config as Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput }
            : {}),
          ...(patch.lastRunAt !== undefined ? { lastRunAt: patch.lastRunAt } : {}),
          ...(patch.lastStatus !== undefined ? { lastStatus: patch.lastStatus } : {}),
          ...(patch.lastDurationMs !== undefined ? { lastDurationMs: patch.lastDurationMs } : {}),
          ...(patch.lastError !== undefined ? { lastError: patch.lastError } : {}),
          ...(patch.nextRunAt !== undefined ? { nextRunAt: patch.nextRunAt } : {}),
        },
      })
    },
    startRun: async (workerKey, startedAt) => {
      const row = await db.workerRun.create({
        data: { workerKey, startedAt, status: "running" },
      })
      return toRunRecord(row)
    },
    finishRun: async (runId, data) => {
      await db.workerRun.update({
        where: { id: runId },
        data: {
          finishedAt: data.finishedAt,
          status: data.status,
          durationMs: data.durationMs,
          ...(data.summary !== undefined
            ? { summary: data.summary as Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput }
            : {}),
          ...(data.error !== undefined ? { error: data.error } : {}),
        },
      })
    },
    log: async (runId, entry) => {
      const row = await db.workerLog.create({
        data: {
          runId,
          level: entry.level,
          message: entry.message,
          ...(entry.context !== undefined
            ? { context: entry.context as Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput }
            : {}),
        },
      })
      return toLogRecord(row)
    },
    listRuns: async (workerKey, limit) => {
      const rows = await db.workerRun.findMany({
        where: { workerKey },
        orderBy: { startedAt: "desc" },
        take: limit,
      })
      return rows.map(toRunRecord)
    },
    listLogs: async (runId, limit) => {
      const rows = await db.workerLog.findMany({
        where: { runId },
        orderBy: { at: "asc" },
        take: limit,
      })
      return rows.map(toLogRecord)
    },
    acquireLease: async (key, now, until) => {
      const result = await db.workerLease.updateMany({
        where: {
          key,
          OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
        },
        data: { lockedUntil: until },
      })
      if (result.count === 1) return true

      const existing = await db.workerLease.findUnique({ where: { key } })
      if (existing === null) {
        try {
          await db.workerLease.create({ data: { key, lockedUntil: until } })
          return true
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            const retry = await db.workerLease.updateMany({
              where: {
                key,
                OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }],
              },
              data: { lockedUntil: until },
            })
            return retry.count === 1
          }
          throw error
        }
      }
      return false
    },
    releaseLease: async (key, lockedUntil) => {
      await db.workerLease.updateMany({
        where: { key, lockedUntil },
        data: { lockedUntil: null },
      })
    },
    saveSettings: async ({ key, worker, series }) => {
      await db.$transaction(async (tx) => {
        await tx.worker.update({
          where: { key },
          data: {
            intervalSeconds: worker.intervalSeconds,
            enabled: worker.enabled,
          },
        })
        if (series) {
          await tx.trackingSeries.update({
            where: { key: series.key },
            data: {
              ...(series.windowSeconds !== undefined ? { windowSeconds: series.windowSeconds } : {}),
              ...(series.retentionSeconds !== undefined ? { retentionSeconds: series.retentionSeconds } : {}),
              enabled: series.enabled,
            },
          })
        }
      })
    },
    failStaleRuns: async (before) => {
      const stale = await db.workerRun.findMany({
        where: { status: "running", startedAt: { lt: before } },
        select: { id: true, startedAt: true },
      })
      for (const run of stale) {
        await db.workerRun.update({
          where: { id: run.id },
          data: {
            status: "failed",
            finishedAt: before,
            durationMs: before.getTime() - run.startedAt.getTime(),
            error: "Worker run did not finish before the lease expired",
          },
        })
      }
      return stale.length
    },
  }
}
