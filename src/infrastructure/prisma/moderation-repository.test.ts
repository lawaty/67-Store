import { describe, expect, it, vi } from "vitest"
import { Prisma, type PrismaClient } from "@prisma/client"
import { AlreadyReportedError } from "@/moderation"
import { createPrismaModerationRepository } from "./moderation-repository"

function makeDb() {
  return {
    report: {
      create: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    moderationAction: {
      create: vi.fn(),
      findMany: vi.fn(),
    },
  } as unknown as PrismaClient
}

const reportRow = {
  id: "report-1",
  reporterClientId: "client-1",
  targetType: "POST" as const,
  targetId: "post-1",
  reason: "SPAM" as const,
  note: "bad",
  status: "OPEN" as const,
  reviewedByClientId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  reviewedAt: null,
}

const mappedReport = {
  id: "report-1",
  reporterClientId: "client-1",
  targetType: "POST" as const,
  targetId: "post-1",
  reason: "SPAM" as const,
  note: "bad",
  status: "OPEN" as const,
  reviewedByClientId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  reviewedAt: null,
}

const actionRow = {
  id: "action-1",
  targetType: "POST" as const,
  targetId: "post-1",
  action: "HIDE" as const,
  reason: "spam wave",
  actorClientId: "admin-1",
  createdAt: new Date("2026-01-02T00:00:00.000Z"),
}

const mappedAction = {
  id: "action-1",
  targetType: "POST" as const,
  targetId: "post-1",
  action: "HIDE" as const,
  reason: "spam wave",
  actorClientId: "admin-1",
  createdAt: new Date("2026-01-02T00:00:00.000Z"),
}

describe("createPrismaModerationRepository.createReport", () => {
  it("passes the right data and returns the mapped row", async () => {
    const db = makeDb()
    ;(db.report.create as ReturnType<typeof vi.fn>).mockResolvedValue(reportRow)
    const repo = createPrismaModerationRepository(db)

    const result = await repo.createReport({
      reporterClientId: "client-1",
      targetType: "POST",
      targetId: "post-1",
      reason: "SPAM",
      note: "bad",
    })

    expect(db.report.create).toHaveBeenCalledWith({
      data: {
        reporterClientId: "client-1",
        targetType: "POST",
        targetId: "post-1",
        reason: "SPAM",
        note: "bad",
      },
    })
    expect(result).toEqual(mappedReport)
  })

  it("defaults note to null when omitted", async () => {
    const db = makeDb()
    ;(db.report.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...reportRow,
      note: null,
    })
    const repo = createPrismaModerationRepository(db)

    const result = await repo.createReport({
      reporterClientId: "client-1",
      targetType: "POST",
      targetId: "post-1",
      reason: "SPAM",
    })

    expect(db.report.create).toHaveBeenCalledWith({
      data: {
        reporterClientId: "client-1",
        targetType: "POST",
        targetId: "post-1",
        reason: "SPAM",
        note: null,
      },
    })
    expect(result.note).toBeNull()
  })

  it("maps P2002 to AlreadyReportedError", async () => {
    const db = makeDb()
    ;(db.report.create as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
        code: "P2002",
        clientVersion: "test",
        meta: { target: ["reporterClientId", "targetType", "targetId"] },
      }),
    )
    const repo = createPrismaModerationRepository(db)

    await expect(
      repo.createReport({
        reporterClientId: "client-1",
        targetType: "POST",
        targetId: "post-1",
        reason: "SPAM",
      }),
    ).rejects.toBeInstanceOf(AlreadyReportedError)
  })

  it("rethrows other errors", async () => {
    const db = makeDb()
    const error = new Error("db down")
    ;(db.report.create as ReturnType<typeof vi.fn>).mockRejectedValue(error)
    const repo = createPrismaModerationRepository(db)

    await expect(
      repo.createReport({
        reporterClientId: "client-1",
        targetType: "POST",
        targetId: "post-1",
        reason: "SPAM",
      }),
    ).rejects.toBe(error)
  })
})

describe("createPrismaModerationRepository.countDistinctReporters", () => {
  it("counts distinct reporters for the target via groupBy", async () => {
    const db = makeDb()
    ;(db.report.groupBy as ReturnType<typeof vi.fn>).mockResolvedValue([
      { reporterClientId: "client-1" },
      { reporterClientId: "client-2" },
      { reporterClientId: "client-3" },
    ])
    const repo = createPrismaModerationRepository(db)

    await expect(repo.countDistinctReporters("POST", "post-1")).resolves.toBe(3)

    expect(db.report.groupBy).toHaveBeenCalledWith({
      by: ["reporterClientId"],
      where: { targetType: "POST", targetId: "post-1" },
    })
  })

  it("returns 0 when there are no reports", async () => {
    const db = makeDb()
    ;(db.report.groupBy as ReturnType<typeof vi.fn>).mockResolvedValue([])
    const repo = createPrismaModerationRepository(db)

    await expect(repo.countDistinctReporters("COMMENT", "comment-1")).resolves.toBe(0)
  })
})

describe("createPrismaModerationRepository.listOpenReports", () => {
  it("returns open reports ordered by createdAt ascending", async () => {
    const db = makeDb()
    ;(db.report.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([reportRow])
    const repo = createPrismaModerationRepository(db)

    await expect(repo.listOpenReports()).resolves.toEqual([mappedReport])

    expect(db.report.findMany).toHaveBeenCalledWith({
      where: { status: "OPEN" },
      orderBy: { createdAt: "asc" },
    })
  })
})

describe("createPrismaModerationRepository.findReportById", () => {
  it("returns mapped report when found", async () => {
    const db = makeDb()
    ;(db.report.findUnique as ReturnType<typeof vi.fn>) = vi.fn().mockResolvedValue(reportRow)
    const repo = createPrismaModerationRepository(db)

    await expect(repo.findReportById("report-1")).resolves.toEqual(mappedReport)
    expect((db.report as any).findUnique).toHaveBeenCalledWith({ where: { id: "report-1" } })
  })

  it("returns null when missing", async () => {
    const db = makeDb()
    ;(db.report.findUnique as ReturnType<typeof vi.fn>) = vi.fn().mockResolvedValue(null)
    const repo = createPrismaModerationRepository(db)

    await expect(repo.findReportById("missing")).resolves.toBeNull()
  })
})

describe("createPrismaModerationRepository.setReportStatus", () => {
  it("updates status and review fields and returns the mapped row", async () => {
    const db = makeDb()
    const reviewedAt = new Date("2026-01-03T00:00:00.000Z")
    ;(db.report.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...reportRow,
      status: "ACTIONED",
      reviewedByClientId: "admin-1",
      reviewedAt,
    })
    const repo = createPrismaModerationRepository(db)

    const result = await repo.setReportStatus("report-1", "ACTIONED", "admin-1", reviewedAt)

    expect(db.report.update).toHaveBeenCalledWith({
      where: { id: "report-1" },
      data: {
        status: "ACTIONED",
        reviewedByClientId: "admin-1",
        reviewedAt,
      },
    })
    expect(result).toEqual({
      ...mappedReport,
      status: "ACTIONED",
      reviewedByClientId: "admin-1",
      reviewedAt,
    })
  })

  it("returns null when the report does not exist (P2025)", async () => {
    const db = makeDb()
    ;(db.report.update as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Record not found", {
        code: "P2025",
        clientVersion: "test",
      }),
    )
    const repo = createPrismaModerationRepository(db)

    await expect(
      repo.setReportStatus("missing", "DISMISSED", "admin-1", new Date("2026-01-03T00:00:00.000Z")),
    ).resolves.toBeNull()
  })

  it("rethrows non-P2025 errors", async () => {
    const db = makeDb()
    const error = new Error("db down")
    ;(db.report.update as ReturnType<typeof vi.fn>).mockRejectedValue(error)
    const repo = createPrismaModerationRepository(db)

    await expect(repo.setReportStatus("report-1", "DISMISSED")).rejects.toBe(error)
  })
})

describe("createPrismaModerationRepository.createAction", () => {
  it("passes the right data and returns the mapped row", async () => {
    const db = makeDb()
    ;(db.moderationAction.create as ReturnType<typeof vi.fn>).mockResolvedValue(actionRow)
    const repo = createPrismaModerationRepository(db)

    const result = await repo.createAction({
      targetType: "POST",
      targetId: "post-1",
      action: "HIDE",
      reason: "spam wave",
      actorClientId: "admin-1",
    })

    expect(db.moderationAction.create).toHaveBeenCalledWith({
      data: {
        targetType: "POST",
        targetId: "post-1",
        action: "HIDE",
        reason: "spam wave",
        actorClientId: "admin-1",
      },
    })
    expect(result).toEqual(mappedAction)
  })

  it("defaults reason to null when omitted", async () => {
    const db = makeDb()
    ;(db.moderationAction.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...actionRow,
      reason: null,
    })
    const repo = createPrismaModerationRepository(db)

    const result = await repo.createAction({
      targetType: "POST",
      targetId: "post-1",
      action: "DISMISS",
      actorClientId: "admin-1",
    })

    expect(db.moderationAction.create).toHaveBeenCalledWith({
      data: {
        targetType: "POST",
        targetId: "post-1",
        action: "DISMISS",
        reason: null,
        actorClientId: "admin-1",
      },
    })
    expect(result.reason).toBeNull()
  })

  it("supports a system (null) actor", async () => {
    const db = makeDb()
    ;(db.moderationAction.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...actionRow,
      action: "HIDE",
      reason: "auto",
      actorClientId: null,
    })
    const repo = createPrismaModerationRepository(db)

    const result = await repo.createAction({
      targetType: "POST",
      targetId: "post-1",
      action: "HIDE",
      reason: "auto",
      actorClientId: null,
    })

    expect(db.moderationAction.create).toHaveBeenCalledWith({
      data: {
        targetType: "POST",
        targetId: "post-1",
        action: "HIDE",
        reason: "auto",
        actorClientId: null,
      },
    })
    expect(result.actorClientId).toBeNull()
  })
})

describe("createPrismaModerationRepository.listActions", () => {
  it("returns actions for the target ordered by createdAt ascending", async () => {
    const db = makeDb()
    ;(db.moderationAction.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([actionRow])
    const repo = createPrismaModerationRepository(db)

    await expect(repo.listActions("POST", "post-1")).resolves.toEqual([mappedAction])

    expect(db.moderationAction.findMany).toHaveBeenCalledWith({
      where: { targetType: "POST", targetId: "post-1" },
      orderBy: { createdAt: "asc" },
    })
  })
})
