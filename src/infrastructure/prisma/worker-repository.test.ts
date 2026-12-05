import { describe, expect, it, vi } from "vitest"
import { Prisma, type PrismaClient } from "@prisma/client"
import { createPrismaWorkerRepository } from "./worker-repository"

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("unique", {
    code: "P2002",
    clientVersion: "test",
  })
}

function createDb(overrides: {
  updateMany?: ReturnType<typeof vi.fn>
  findUnique?: ReturnType<typeof vi.fn>
  create?: ReturnType<typeof vi.fn>
  workerUpdate?: ReturnType<typeof vi.fn>
  seriesUpdate?: ReturnType<typeof vi.fn>
} = {}) {
  const workerLease = {
    updateMany: overrides.updateMany ?? vi.fn(async () => ({ count: 1 })),
    findUnique: overrides.findUnique ?? vi.fn(async () => null),
    create: overrides.create ?? vi.fn(async () => ({})),
  }
  const worker = { update: overrides.workerUpdate ?? vi.fn(async () => ({})) }
  const trackingSeries = { update: overrides.seriesUpdate ?? vi.fn(async () => ({})) }
  const db = {
    workerLease,
    worker,
    trackingSeries,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ worker, trackingSeries }),
  }
  return { db: db as unknown as PrismaClient, workerLease, worker, trackingSeries }
}

describe("createPrismaWorkerRepository", () => {
  it("acquires the lease when the conditional update wins", async () => {
    const { db, workerLease } = createDb()
    const repo = createPrismaWorkerRepository(db)
    const now = new Date("2026-01-01T00:00:00Z")
    const until = new Date("2026-01-01T00:05:00Z")

    await expect(repo.acquireLease("tick", now, until)).resolves.toBe(true)
    expect(workerLease.updateMany).toHaveBeenCalledWith({
      where: { key: "tick", OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
      data: { lockedUntil: until },
    })
  })

  it("returns false when the lease is held by another tick", async () => {
    const { db } = createDb({
      updateMany: vi.fn(async () => ({ count: 0 })),
      findUnique: vi.fn(async () => ({ key: "tick", lockedUntil: new Date("2026-01-01T00:05:00Z") })),
    })
    const repo = createPrismaWorkerRepository(db)

    await expect(
      repo.acquireLease("tick", new Date("2026-01-01T00:00:00Z"), new Date("2026-01-01T00:05:00Z")),
    ).resolves.toBe(false)
  })

  it("retries the conditional update when the lease row is created concurrently", async () => {
    const updateMany = vi
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 })
    const create = vi.fn(async () => {
      throw uniqueViolation()
    })
    const { db } = createDb({ updateMany, findUnique: vi.fn(async () => null), create })
    const repo = createPrismaWorkerRepository(db)
    const now = new Date("2026-01-01T00:00:00Z")
    const until = new Date("2026-01-01T00:05:00Z")

    await expect(repo.acquireLease("tick", now, until)).resolves.toBe(true)
    expect(create).toHaveBeenCalledTimes(1)
    expect(updateMany).toHaveBeenCalledTimes(2)
  })

  it("releases only the lease it acquired (lockedUntil fence)", async () => {
    const updateMany = vi.fn(async () => ({ count: 1 }))
    const { db } = createDb({ updateMany })
    const repo = createPrismaWorkerRepository(db)
    const lockedUntil = new Date("2026-01-01T00:05:00Z")

    await repo.releaseLease("tick", lockedUntil)

    expect(updateMany).toHaveBeenCalledWith({
      where: { key: "tick", lockedUntil },
      data: { lockedUntil: null },
    })
  })

  it("saves worker and series settings in one transaction", async () => {
    const workerUpdate = vi.fn(async () => ({}))
    const seriesUpdate = vi.fn(async () => ({}))
    const { db } = createDb({ workerUpdate, seriesUpdate })
    const repo = createPrismaWorkerRepository(db)

    await repo.saveSettings({
      key: "p2p",
      worker: { intervalSeconds: 60, enabled: true },
      series: { key: "p2p:usdt", windowSeconds: 3600, retentionSeconds: 86400, enabled: true },
    })

    expect(workerUpdate).toHaveBeenCalledWith({
      where: { key: "p2p" },
      data: { intervalSeconds: 60, enabled: true },
    })
    expect(seriesUpdate).toHaveBeenCalledWith({
      where: { key: "p2p:usdt" },
      data: { windowSeconds: 3600, retentionSeconds: 86400, enabled: true },
    })
  })

  it("saves only the worker when it is not series-backed", async () => {
    const workerUpdate = vi.fn(async () => ({}))
    const seriesUpdate = vi.fn(async () => ({}))
    const { db } = createDb({ workerUpdate, seriesUpdate })
    const repo = createPrismaWorkerRepository(db)

    await repo.saveSettings({
      key: "plain",
      worker: { intervalSeconds: 90, enabled: false },
    })

    expect(workerUpdate).toHaveBeenCalledWith({
      where: { key: "plain" },
      data: { intervalSeconds: 90, enabled: false },
    })
    expect(seriesUpdate).not.toHaveBeenCalled()
  })
})
