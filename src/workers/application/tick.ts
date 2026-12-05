import type { WorkerRecord, WorkerRepository } from "../ports/worker-repository"

export type WorkerExecutor = () => Promise<unknown>
export type WorkerRegistry = Readonly<Record<string, WorkerExecutor>>
export type TickResult = {
  locked: boolean
  ran: { key: string; status: "ok" | "failed"; durationMs: number; error?: string }[]
}

export function createTick({
  workers,
  registry,
  now,
  leaseSeconds = 300,
  staleRunSeconds = leaseSeconds * 2,
}: {
  workers: WorkerRepository
  registry: WorkerRegistry
  now: () => Date
  leaseSeconds?: number
  staleRunSeconds?: number
}) {
  return async function tick(): Promise<TickResult> {
    const nowDate = now()
    const nowMs = nowDate.getTime()
    const until = new Date(nowMs + leaseSeconds * 1000)
    const acquired = await workers.acquireLease("tick", nowDate, until)
    if (!acquired) {
      return { locked: true, ran: [] }
    }

    const ran: TickResult["ran"] = []
    try {
      await workers.failStaleRuns(new Date(nowMs - staleRunSeconds * 1000))
      const due = await workers.listDue(nowDate)
      for (const worker of due) {
        await runOne(worker, { workers, registry, ran })
      }
    } finally {
      await workers.releaseLease("tick", until)
    }
    return { locked: false, ran }
  }
}

async function runOne(
  worker: WorkerRecord,
  {
    workers,
    registry,
    ran,
  }: {
    workers: WorkerRepository
    registry: WorkerRegistry
    ran: TickResult["ran"]
  },
): Promise<void> {
  const executor = registry[worker.key]
  if (executor === undefined) {
    const startedAt = new Date()
    const run = await workers.startRun(worker.key, startedAt)
    const finishedAt = new Date()
    const durationMs = finishedAt.getTime() - startedAt.getTime()
    const error = `No executor registered for worker ${worker.key}`
    await workers.finishRun(run.id, {
      finishedAt,
      status: "failed",
      durationMs,
      error,
    })
    await workers.update(worker.key, {
      lastRunAt: startedAt,
      lastStatus: "failed",
      lastDurationMs: durationMs,
      lastError: error,
      nextRunAt: new Date(finishedAt.getTime() + worker.intervalSeconds * 1000),
    })
    ran.push({ key: worker.key, status: "failed", durationMs, error })
    return
  }

  const startedAt = new Date()
  const run = await workers.startRun(worker.key, startedAt)
  try {
    const summary = await executor()
    const finishedAt = new Date()
    const durationMs = finishedAt.getTime() - startedAt.getTime()
    await workers.finishRun(run.id, {
      finishedAt,
      status: "ok",
      durationMs,
      summary: summary ?? null,
    })
    await workers.update(worker.key, {
      lastRunAt: startedAt,
      lastStatus: "ok",
      lastDurationMs: durationMs,
      lastError: null,
      nextRunAt: new Date(finishedAt.getTime() + worker.intervalSeconds * 1000),
    })
    ran.push({ key: worker.key, status: "ok", durationMs })
  } catch (err) {
    const finishedAt = new Date()
    const durationMs = finishedAt.getTime() - startedAt.getTime()
    const message = err instanceof Error ? err.message : String(err)
    const stack = err instanceof Error ? err.stack : undefined
    try {
      await workers.log(run.id, {
        level: "error",
        message,
        context: stack ? { stack } : null,
      })
    } catch {
      // Logging is best-effort; the run still has to be finished below.
    }
    await workers.finishRun(run.id, {
      finishedAt,
      status: "failed",
      durationMs,
      error: message,
    })
    await workers.update(worker.key, {
      lastRunAt: startedAt,
      lastStatus: "failed",
      lastDurationMs: durationMs,
      lastError: message,
      nextRunAt: new Date(finishedAt.getTime() + worker.intervalSeconds * 1000),
    })
    ran.push({ key: worker.key, status: "failed", durationMs, error: message })
  }
}
