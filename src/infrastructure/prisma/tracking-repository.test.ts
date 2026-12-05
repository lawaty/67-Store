import { describe, expect, it, vi } from "vitest"
import { Prisma, type PrismaClient } from "@prisma/client"
import { createPrismaTrackingRepository } from "./tracking-repository"

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("unique", {
    code: "P2002",
    clientVersion: "test",
  })
}

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: "w1",
    seriesKey: "p2p:usdt",
    subjectKey: "",
    windowStart: new Date("2026-01-01T00:00:00.000Z"),
    windowSeconds: 3600,
    minValue: 48000,
    maxValue: 54000,
    avgValue: 50700,
    currentValue: 52000,
    sampleCount: 1,
    sampleWeight: 10,
    metadata: { offerCount: 10 },
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  }
}

function createDb() {
  const trackingWindow = {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(async () => []),
    deleteMany: vi.fn(async () => ({ count: 0 })),
  }
  const db = {
    trackingWindow,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn({ trackingWindow }),
  } as unknown as PrismaClient
  return { db, trackingWindow }
}

const sample = {
  seriesKey: "p2p:usdt",
  windowStart: new Date("2026-01-01T00:00:00.000Z"),
  windowSeconds: 3600,
  value: 52000,
  weight: 10,
  minValue: 48000,
  maxValue: 54000,
  avgValue: 50700,
  metadata: { offerCount: 10, priceSumValue: 507000 },
}

describe("createPrismaTrackingRepository.recordSample", () => {
  it("creates a new window from a range sample", async () => {
    const { db, trackingWindow } = createDb()
    trackingWindow.findFirst.mockResolvedValueOnce(null)
    trackingWindow.create.mockImplementationOnce(async ({ data }: any) => ({
      ...data,
      id: "w1",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    }))
    const repo = createPrismaTrackingRepository(db)

    const result = await repo.recordSample(sample)

    expect(trackingWindow.create).toHaveBeenCalledTimes(1)
    expect(trackingWindow.create.mock.calls[0][0].data).toMatchObject({
      seriesKey: "p2p:usdt",
      windowStart: sample.windowStart,
      windowSeconds: 3600,
      minValue: 48000,
      maxValue: 54000,
      avgValue: 50700,
      currentValue: 52000,
      sampleCount: 1,
      sampleWeight: 10,
      metadata: sample.metadata,
    })
    expect(result.currentValue).toBe(52000)
    expect(result.metadata).toEqual(sample.metadata)
  })

  it("updates an existing window and preserves stored metadata when the sample has none", async () => {
    const existing = row()
    const { db, trackingWindow } = createDb()
    trackingWindow.findFirst.mockResolvedValueOnce(existing)
    trackingWindow.update.mockImplementationOnce(async ({ data }: any) => ({ ...existing, ...data }))
    const repo = createPrismaTrackingRepository(db)

    const result = await repo.recordSample({
      ...sample,
      value: 53000,
      avgValue: 53000,
      weight: 10,
      metadata: undefined,
    })

    expect(trackingWindow.create).not.toHaveBeenCalled()
    expect(trackingWindow.update).toHaveBeenCalledTimes(1)
    expect(trackingWindow.update.mock.calls[0][0].data).toMatchObject({
      minValue: 48000,
      maxValue: 54000,
      avgValue: 51850,
      currentValue: 53000,
      sampleCount: 2,
      sampleWeight: 20,
      metadata: { offerCount: 10 },
    })
    expect(result.avgValue).toBe(51850)
  })

  it("retries as an update when a concurrent insert wins the unique key", async () => {
    const existing = row()
    const { db, trackingWindow } = createDb()
    trackingWindow.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing)
    trackingWindow.create.mockRejectedValueOnce(uniqueViolation())
    trackingWindow.update.mockImplementationOnce(async ({ data }: any) => ({ ...existing, ...data }))
    const repo = createPrismaTrackingRepository(db)

    const result = await repo.recordSample(sample)

    expect(trackingWindow.create).toHaveBeenCalledTimes(1)
    expect(trackingWindow.update).toHaveBeenCalledTimes(1)
    expect(trackingWindow.update.mock.calls[0][0].where).toEqual({ id: "w1" })
    expect(result.currentValue).toBe(52000)
  })

  it("prunes windows before the cutoff", async () => {
    const { db, trackingWindow } = createDb()
    trackingWindow.deleteMany.mockResolvedValueOnce({ count: 3 })
    const repo = createPrismaTrackingRepository(db)
    const before = new Date("2026-01-01T00:00:00.000Z")

    await expect(repo.prune({ seriesKey: "p2p:usdt", before })).resolves.toBe(3)
    expect(trackingWindow.deleteMany).toHaveBeenCalledWith({
      where: { seriesKey: "p2p:usdt", windowStart: { lt: before } },
    })
  })
})
