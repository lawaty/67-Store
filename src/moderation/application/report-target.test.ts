import { describe, expect, it, vi } from "vitest"
import { AlreadyReportedError } from "@/moderation"
import type { ModerationRepository, ReportRecord } from "@/moderation/ports/moderation-repository"
import { reportTarget } from "./report-target"

function makeReport(overrides: Partial<ReportRecord> = {}): ReportRecord {
  return {
    id: "report-1",
    reporterClientId: "reporter-1",
    targetType: "POST",
    targetId: "post-1",
    reason: "SPAM",
    note: null,
    status: "OPEN",
    reviewedByClientId: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    reviewedAt: null,
    ...overrides,
  }
}

function makeRepo(overrides: Partial<ModerationRepository> = {}): ModerationRepository {
  return {
    createReport: vi.fn().mockResolvedValue(makeReport()),
    findReportById: vi.fn().mockResolvedValue(null),
    countDistinctReporters: vi.fn().mockResolvedValue(1),
    listOpenReports: vi.fn().mockResolvedValue([]),
    setReportStatus: vi.fn().mockResolvedValue(null),
    createAction: vi.fn().mockResolvedValue({
      id: "action-1",
      targetType: "POST",
      targetId: "post-1",
      action: "HIDE",
      reason: "auto",
      actorClientId: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    }),
    listActions: vi.fn().mockResolvedValue([]),
    ...overrides,
  }
}

function makeContent() {
  return {
    setContentStatus: vi.fn().mockResolvedValue(undefined),
  }
}

describe("reportTarget", () => {
  it("third distinct report hides and writes exactly one HIDE action", async () => {
    const repo = makeRepo({
      createReport: vi.fn().mockResolvedValue(makeReport({ id: "report-3" })),
      countDistinctReporters: vi.fn().mockResolvedValue(3),
    })
    const content = makeContent()

    const result = await reportTarget(
      { repo, content },
      {
        reporterClientId: "reporter-3",
        targetType: "POST",
        targetId: "post-1",
        reason: "SPAM",
      },
    )

    expect(result).toEqual({ reportId: "report-3", hidden: true })
    expect(repo.createReport).toHaveBeenCalledWith({
      reporterClientId: "reporter-3",
      targetType: "POST",
      targetId: "post-1",
      reason: "SPAM",
      note: undefined,
    })
    expect(repo.countDistinctReporters).toHaveBeenCalledWith("POST", "post-1")
    expect(content.setContentStatus).toHaveBeenCalledTimes(1)
    expect(content.setContentStatus).toHaveBeenCalledWith({
      targetType: "POST",
      targetId: "post-1",
      status: "HIDDEN",
    })
    expect(repo.createAction).toHaveBeenCalledTimes(1)
    expect(repo.createAction).toHaveBeenCalledWith({
      targetType: "POST",
      targetId: "post-1",
      action: "HIDE",
      reason: "auto",
      actorClientId: null,
    })
  })

  it("sexual hides at one report (immediate reason)", async () => {
    const repo = makeRepo({
      createReport: vi.fn().mockResolvedValue(makeReport({ id: "r-sex", reason: "SEXUAL" })),
      countDistinctReporters: vi.fn().mockResolvedValue(1),
    })
    const content = makeContent()

    const result = await reportTarget(
      { repo, content },
      {
        reporterClientId: "reporter-1",
        targetType: "COMMENT",
        targetId: "comment-1",
        reason: "SEXUAL",
      },
    )

    expect(result).toEqual({ reportId: "r-sex", hidden: true })
    expect(content.setContentStatus).toHaveBeenCalledWith({
      targetType: "COMMENT",
      targetId: "comment-1",
      status: "HIDDEN",
    })
    expect(repo.createAction).toHaveBeenCalledWith({
      targetType: "COMMENT",
      targetId: "comment-1",
      action: "HIDE",
      reason: "auto",
      actorClientId: null,
    })
  })

  it("self-harm hides at one report (immediate reason)", async () => {
    const repo = makeRepo({
      createReport: vi.fn().mockResolvedValue(makeReport({ id: "r-sh", reason: "SELF_HARM" })),
      countDistinctReporters: vi.fn().mockResolvedValue(1),
    })
    const content = makeContent()

    const result = await reportTarget(
      { repo, content },
      {
        reporterClientId: "reporter-1",
        targetType: "POST",
        targetId: "post-9",
        reason: "SELF_HARM",
      },
    )

    expect(result.hidden).toBe(true)
    expect(repo.createAction).toHaveBeenCalledTimes(1)
    expect(content.setContentStatus).toHaveBeenCalledTimes(1)
  })

  it("below threshold does not hide and writes no action", async () => {
    const repo = makeRepo({
      countDistinctReporters: vi.fn().mockResolvedValue(2),
    })
    const content = makeContent()

    const result = await reportTarget(
      { repo, content },
      {
        reporterClientId: "reporter-2",
        targetType: "POST",
        targetId: "post-1",
        reason: "SPAM",
      },
    )

    expect(result).toEqual({ reportId: "report-1", hidden: false })
    expect(content.setContentStatus).not.toHaveBeenCalled()
    expect(repo.createAction).not.toHaveBeenCalled()
  })

  it("propagates duplicate report error", async () => {
    const repo = makeRepo({
      createReport: vi.fn().mockRejectedValue(new AlreadyReportedError()),
    })
    const content = makeContent()

    await expect(
      reportTarget(
        { repo, content },
        {
          reporterClientId: "reporter-1",
          targetType: "POST",
          targetId: "post-1",
          reason: "SPAM",
        },
      ),
    ).rejects.toBeInstanceOf(AlreadyReportedError)

    expect(repo.countDistinctReporters).not.toHaveBeenCalled()
    expect(content.setContentStatus).not.toHaveBeenCalled()
    expect(repo.createAction).not.toHaveBeenCalled()
  })

  it("records profile target without hiding even when threshold is met", async () => {
    const repo = makeRepo({
      createReport: vi.fn().mockResolvedValue(
        makeReport({ id: "r-profile", targetType: "PROFILE", targetId: "client-9" }),
      ),
      countDistinctReporters: vi.fn().mockResolvedValue(5),
    })
    const content = makeContent()

    const result = await reportTarget(
      { repo, content },
      {
        reporterClientId: "reporter-1",
        targetType: "PROFILE",
        targetId: "client-9",
        reason: "HARASSMENT",
      },
    )

    expect(result).toEqual({ reportId: "r-profile", hidden: false })
    expect(repo.createReport).toHaveBeenCalledTimes(1)
    expect(content.setContentStatus).not.toHaveBeenCalled()
    expect(repo.createAction).not.toHaveBeenCalled()
  })

  it("action actor is null on auto-hide", async () => {
    const repo = makeRepo({
      countDistinctReporters: vi.fn().mockResolvedValue(1),
      createReport: vi.fn().mockResolvedValue(makeReport({ reason: "SEXUAL" })),
    })
    const content = makeContent()

    await reportTarget(
      { repo, content },
      {
        reporterClientId: "reporter-1",
        targetType: "POST",
        targetId: "post-1",
        reason: "SEXUAL",
      },
    )

    expect(repo.createAction).toHaveBeenCalledWith(
      expect.objectContaining({ actorClientId: null, action: "HIDE", reason: "auto" }),
    )
  })
})
