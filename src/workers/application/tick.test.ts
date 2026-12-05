import { describe, expect, it } from "vitest"
import { createTick, type WorkerRegistry } from "./tick"
import type {
  WorkerLogRecord,
  WorkerRecord,
  WorkerRepository,
  WorkerRunRecord,
  WorkerUpdate,
} from "../ports/worker-repository"

class FakeWorkerRepository implements WorkerRepository {
  workers: WorkerRecord[]
  runs: WorkerRunRecord[] = []
  logs: WorkerLogRecord[] = []
  leases = new Map<string, Date | null>()
  failStaleRunsCalls: Date[] = []
  acquireLeaseCalls: { key: string; now: Date; until: Date }[] = []
  releaseLeaseCalls: { key: string; lockedUntil: Date }[] = []
  private runSeq = 0
  private logSeq = 0

  constructor(workers: WorkerRecord[]) {
    this.workers = workers.map((w) => ({ ...w }))
  }

  async list(): Promise<WorkerRecord[]> {
    return [...this.workers].sort((a, b) => a.key.localeCompare(b.key)).map(cloneWorker)
  }

  async listDue(now: Date): Promise<WorkerRecord[]> {
    return this.workers
      .filter((w) => w.enabled && (w.nextRunAt === null || w.nextRunAt.getTime() <= now.getTime()))
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(cloneWorker)
  }

  async get(key: string): Promise<WorkerRecord | null> {
    const w = this.workers.find((x) => x.key === key)
    return w ? cloneWorker(w) : null
  }

  async update(key: string, patch: WorkerUpdate): Promise<void> {
    const idx = this.workers.findIndex((x) => x.key === key)
    if (idx === -1) throw new Error(`missing worker ${key}`)
    this.workers[idx] = { ...this.workers[idx], ...patch }
  }

  async startRun(workerKey: string, startedAt: Date): Promise<WorkerRunRecord> {
    const run: WorkerRunRecord = {
      id: `run-${++this.runSeq}`,
      workerKey,
      startedAt,
      finishedAt: null,
      status: "running",
      durationMs: null,
      summary: null,
      error: null,
    }
    this.runs.push(run)
    return { ...run }
  }

  async finishRun(
    runId: string,
    data: {
      finishedAt: Date
      status: string
      durationMs: number | null
      summary?: unknown | null
      error?: string | null
    },
  ): Promise<void> {
    const idx = this.runs.findIndex((r) => r.id === runId)
    if (idx === -1) throw new Error(`missing run ${runId}`)
    this.runs[idx] = {
      ...this.runs[idx],
      finishedAt: data.finishedAt,
      status: data.status,
      durationMs: data.durationMs,
      summary: data.summary !== undefined ? data.summary : this.runs[idx].summary,
      error: data.error !== undefined ? data.error : this.runs[idx].error,
    }
  }

  async log(
    runId: string,
    entry: { level: string; message: string; context?: unknown | null },
  ): Promise<WorkerLogRecord> {
    const rec: WorkerLogRecord = {
      id: `log-${++this.logSeq}`,
      runId,
      at: new Date(),
      level: entry.level,
      message: entry.message,
      context: entry.context ?? null,
    }
    this.logs.push(rec)
    return { ...rec }
  }

  async listRuns(workerKey: string, limit: number): Promise<WorkerRunRecord[]> {
    return this.runs
      .filter((r) => r.workerKey === workerKey)
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .slice(0, limit)
      .map((r) => ({ ...r }))
  }

  async listLogs(runId: string, limit: number): Promise<WorkerLogRecord[]> {
    return this.logs
      .filter((l) => l.runId === runId)
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, limit)
      .map((l) => ({ ...l }))
  }

  async acquireLease(key: string, now: Date, until: Date): Promise<boolean> {
    this.acquireLeaseCalls.push({ key, now, until })
    const current = this.leases.get(key)
    if (current && current.getTime() >= now.getTime()) return false
    this.leases.set(key, until)
    return true
  }

  async releaseLease(key: string, lockedUntil: Date): Promise<void> {
    this.releaseLeaseCalls.push({ key, lockedUntil })
    const current = this.leases.get(key)
    if (current && current.getTime() === lockedUntil.getTime()) {
      this.leases.set(key, null)
    }
  }

  async saveSettings(): Promise<void> {}

  async failStaleRuns(before: Date): Promise<number> {
    this.failStaleRunsCalls.push(before)
    let count = 0
    for (let i = 0; i < this.runs.length; i++) {
      const run = this.runs[i]
      if (run.status === "running" && run.startedAt.getTime() < before.getTime()) {
        this.runs[i] = {
          ...run,
          status: "failed",
          finishedAt: before,
          durationMs: before.getTime() - run.startedAt.getTime(),
          error: "Worker run did not finish before the lease expired",
        }
        count++
      }
    }
    return count
  }
}

function cloneWorker(w: WorkerRecord): WorkerRecord {
  return { ...w }
}

function worker(key: string, overrides: Partial<WorkerRecord> = {}): WorkerRecord {
  return {
    key,
    label: key,
    intervalSeconds: 60,
    enabled: true,
    config: null,
    lastRunAt: null,
    lastStatus: null,
    lastDurationMs: null,
    lastError: null,
    nextRunAt: null,
    ...overrides,
  }
}

describe("createTick", () => {
  it("no due workers → no runs", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([worker("a", { nextRunAt: new Date("2026-01-01T01:00:00Z") })])
    const tick = createTick({ workers: repo, registry: {}, now: () => now })
    const result = await tick()
    expect(result).toEqual({ locked: false, ran: [] })
    expect(repo.runs).toHaveLength(0)
  })

  it("due worker runs, summary recorded, nextRunAt set to finish + interval", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([worker("a", { intervalSeconds: 120, nextRunAt: null })])
    const registry: WorkerRegistry = { a: async () => ({ ok: true }) }
    const tick = createTick({ workers: repo, registry, now: () => now })
    const result = await tick()
    expect(result.locked).toBe(false)
    expect(result.ran).toHaveLength(1)
    expect(result.ran[0].key).toBe("a")
    expect(result.ran[0].status).toBe("ok")
    expect(result.ran[0].durationMs).toBeGreaterThanOrEqual(0)
    expect(repo.runs).toHaveLength(1)
    expect(repo.runs[0].status).toBe("ok")
    expect(repo.runs[0].summary).toEqual({ ok: true })
    const updated = repo.workers.find((w) => w.key === "a")!
    expect(updated.lastStatus).toBe("ok")
    expect(updated.lastError).toBeNull()
    expect(updated.lastRunAt).not.toBeNull()
    expect(updated.lastDurationMs).toBe(repo.runs[0].durationMs)
    expect(updated.nextRunAt).not.toBeNull()
    const expectedNext = repo.runs[0].finishedAt!.getTime() + 120 * 1000
    expect(updated.nextRunAt!.getTime()).toBe(expectedNext)
  })

  it("disabled worker is not due and does not run", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([worker("a", { enabled: false, nextRunAt: null })])
    const registry: WorkerRegistry = { a: async () => "x" }
    const tick = createTick({ workers: repo, registry, now: () => now })
    const result = await tick()
    expect(result.ran).toHaveLength(0)
    expect(repo.runs).toHaveLength(0)
  })

  it("failure records a failed run, sets lastError, and next due worker still runs", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([
      worker("a", { intervalSeconds: 30, nextRunAt: null }),
      worker("b", { intervalSeconds: 30, nextRunAt: null }),
    ])
    const registry: WorkerRegistry = {
      a: async () => {
        throw new Error("boom")
      },
      b: async () => ({ b: true }),
    }
    const tick = createTick({ workers: repo, registry, now: () => now })
    const result = await tick()
    expect(result.ran.map((r) => [r.key, r.status])).toEqual([
      ["a", "failed"],
      ["b", "ok"],
    ])
    expect(result.ran[0].error).toBe("boom")
    expect(repo.runs).toHaveLength(2)
    expect(repo.runs[0].status).toBe("failed")
    expect(repo.runs[0].error).toBe("boom")
    expect(repo.runs[1].status).toBe("ok")
    const wa = repo.workers.find((w) => w.key === "a")!
    expect(wa.lastStatus).toBe("failed")
    expect(wa.lastError).toBe("boom")
    expect(wa.nextRunAt).not.toBeNull()
    expect(repo.logs.some((l) => l.runId === repo.runs[0].id && l.level === "error" && l.message === "boom")).toBe(true)
  })

  it("lease already held → locked: true and nothing runs", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([worker("a", { nextRunAt: null })])
    repo.leases.set("tick", new Date("2026-01-01T00:10:00Z"))
    const registry: WorkerRegistry = { a: async () => "x" }
    const tick = createTick({ workers: repo, registry, now: () => now })
    const result = await tick()
    expect(result).toEqual({ locked: true, ran: [] })
    expect(repo.runs).toHaveLength(0)
    expect(repo.failStaleRunsCalls).toHaveLength(0)
    expect(repo.releaseLeaseCalls).toHaveLength(0)
  })

  it("missing executor records a failed run", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([worker("a", { intervalSeconds: 60, nextRunAt: null })])
    const tick = createTick({ workers: repo, registry: {}, now: () => now })
    const result = await tick()
    expect(result.ran).toEqual([
      {
        key: "a",
        status: "failed",
        durationMs: expect.any(Number),
        error: "No executor registered for worker a",
      },
    ])
    expect(repo.runs).toHaveLength(1)
    expect(repo.runs[0].status).toBe("failed")
    expect(repo.runs[0].error).toBe("No executor registered for worker a")
    const wa = repo.workers.find((w) => w.key === "a")!
    expect(wa.lastStatus).toBe("failed")
    expect(wa.lastError).toBe("No executor registered for worker a")
  })

  it("failStaleRuns called with the expected cutoff", async () => {
    const now = new Date("2026-01-01T00:10:00Z")
    const repo = new FakeWorkerRepository([])
    const tick = createTick({ workers: repo, registry: {}, now: () => now, leaseSeconds: 300 })
    await tick()
    expect(repo.failStaleRunsCalls).toHaveLength(1)
    expect(repo.failStaleRunsCalls[0].toISOString()).toBe("2026-01-01T00:00:00.000Z")
  })

  it("releases the lease with the lockedUntil it acquired", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([])
    const tick = createTick({ workers: repo, registry: {}, now: () => now })

    await tick()

    expect(repo.releaseLeaseCalls).toHaveLength(1)
    expect(repo.releaseLeaseCalls[0].key).toBe("tick")
    expect(repo.releaseLeaseCalls[0].lockedUntil.toISOString()).toBe("2026-01-01T00:05:00.000Z")
  })

  it("workers run in the repository's due order (sequential)", async () => {
    const now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([
      worker("b", { nextRunAt: null }),
      worker("a", { nextRunAt: null }),
      worker("c", { nextRunAt: null }),
    ])
    const order: string[] = []
    const registry: WorkerRegistry = {
      a: async () => {
        order.push("a")
      },
      b: async () => {
        order.push("b")
      },
      c: async () => {
        order.push("c")
      },
    }
    const tick = createTick({ workers: repo, registry, now: () => now })
    const result = await tick()
    expect(order).toEqual(["a", "b", "c"])
    expect(result.ran.map((r) => r.key)).toEqual(["a", "b", "c"])
  })

  it("uses a fresh clock time on each tick call", async () => {
    let now = new Date("2026-01-01T00:00:00Z")
    const repo = new FakeWorkerRepository([
      worker("a", { intervalSeconds: 60, nextRunAt: new Date("2026-01-01T00:01:00Z") }),
    ])
    const registry: WorkerRegistry = { a: async () => "ok" }
    const tick = createTick({ workers: repo, registry, now: () => now })

    const first = await tick()
    expect(first.ran).toHaveLength(0)
    expect(repo.acquireLeaseCalls[0].now.toISOString()).toBe("2026-01-01T00:00:00.000Z")

    now = new Date("2026-01-01T00:01:00Z")
    const second = await tick()
    expect(second.ran.map((r) => r.key)).toEqual(["a"])
    expect(repo.acquireLeaseCalls[1].now.toISOString()).toBe("2026-01-01T00:01:00.000Z")
  })
})
