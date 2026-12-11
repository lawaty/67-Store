import { describe, expect, it } from "vitest"
import { AlreadyReportedError, type ModerationActionRecord, type ModerationRepository, type ReportRecord } from "@/moderation"
import type { ContentRepository, CommentRecord, ContentStatus, PostRecord, ReactionRecord } from "@/content"
import { createModerationApi } from "./moderation"

class InMemoryModerationRepo implements ModerationRepository {
  private seq = 0
  readonly reports: ReportRecord[] = []
  readonly actions: ModerationActionRecord[] = []

  async createReport(input: {
    reporterClientId: string
    targetType: ReportRecord["targetType"]
    targetId: string
    reason: ReportRecord["reason"]
    note?: string | null
  }): Promise<ReportRecord> {
    const existing = this.reports.find(
      (r) =>
        r.reporterClientId === input.reporterClientId &&
        r.targetType === input.targetType &&
        r.targetId === input.targetId,
    )
    if (existing) throw new AlreadyReportedError()
    this.seq += 1
    const record: ReportRecord = {
      id: `r-${this.seq}`,
      reporterClientId: input.reporterClientId,
      targetType: input.targetType,
      targetId: input.targetId,
      reason: input.reason,
      note: input.note ?? null,
      status: "OPEN",
      reviewedByClientId: null,
      createdAt: new Date(`2026-01-0${this.seq}T00:00:00.000Z`),
      reviewedAt: null,
    }
    this.reports.push(record)
    return record
  }

  async findReportById(id: string): Promise<ReportRecord | null> {
    const r = this.reports.find((x) => x.id === id)
    return r ? { ...r } : null
  }

  async countDistinctReporters(targetType: ReportRecord["targetType"], targetId: string): Promise<number> {
    return new Set(this.reports.filter((r) => r.targetType === targetType && r.targetId === targetId).map((r) => r.reporterClientId)).size
  }

  async listOpenReports(): Promise<ReportRecord[]> {
    return this.reports.filter((r) => r.status === "OPEN").map((r) => ({ ...r }))
  }

  async setReportStatus(
    id: string,
    status: ReportRecord["status"],
    reviewedByClientId?: string | null,
    reviewedAt?: Date | null,
  ): Promise<ReportRecord | null> {
    const r = this.reports.find((x) => x.id === id)
    if (!r) return null
    r.status = status
    r.reviewedByClientId = reviewedByClientId ?? null
    r.reviewedAt = reviewedAt ?? null
    return { ...r }
  }

  async createAction(input: {
    targetType: ModerationActionRecord["targetType"]
    targetId: string
    action: ModerationActionRecord["action"]
    reason?: string | null
    actorClientId: string | null
  }): Promise<ModerationActionRecord> {
    this.seq += 1
    const record: ModerationActionRecord = {
      id: `a-${this.seq}`,
      targetType: input.targetType,
      targetId: input.targetId,
      action: input.action,
      reason: input.reason ?? null,
      actorClientId: input.actorClientId,
      createdAt: new Date(`2026-01-0${this.seq}T00:00:00.000Z`),
    }
    this.actions.push(record)
    return record
  }

  async listActions(targetType: ModerationActionRecord["targetType"], targetId: string): Promise<ModerationActionRecord[]> {
    return this.actions.filter((a) => a.targetType === targetType && a.targetId === targetId).map((a) => ({ ...a }))
  }
}

class InMemoryContentRepo implements ContentRepository {
  readonly postStatuses = new Map<string, ContentStatus>()
  readonly commentStatuses = new Map<string, ContentStatus>()

  async createPost(_input: { authorClientId: string; body: string; mediaUrl?: string | null }): Promise<PostRecord> {
    throw new Error("not used")
  }
  async findPostById(_id: string): Promise<PostRecord | null> { return null }
  async countPostsSince(_authorClientId: string, _since: Date): Promise<number> { return 0 }
  async listFeedPosts(_input: { authorIds?: readonly string[]; excludeAuthorIds?: readonly string[]; limit?: number }): Promise<PostRecord[]> { return [] }
  async createComment(_input: { postId: string; authorClientId: string; body: string }): Promise<CommentRecord> {
    throw new Error("not used")
  }
  async findCommentById(_id: string): Promise<CommentRecord | null> { return null }
  async listComments(_postId: string): Promise<CommentRecord[]> { return [] }
  async countCommentsSince(_authorClientId: string, _since: Date): Promise<number> { return 0 }
  async addReaction(_input: { clientId: string; postId?: string | null; commentId?: string | null; kind?: string }): Promise<ReactionRecord> {
    throw new Error("not used")
  }
  async removeReaction(_input: { clientId: string; postId?: string | null; commentId?: string | null; kind?: string }): Promise<void> {}
  async countReactions(_input: { postId?: string | null; commentId?: string | null; kind?: string }): Promise<number> { return 0 }
  async setPostStatus(id: string, status: ContentStatus): Promise<void> {
    this.postStatuses.set(id, status)
  }
  async setCommentStatus(id: string, status: ContentStatus): Promise<void> {
    this.commentStatuses.set(id, status)
  }
}

describe("createModerationApi", () => {
  it("reports a post and returns hidden:false below threshold", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })

    const result = await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })

    expect(result).toEqual({ hidden: false })
    expect(repo.reports).toHaveLength(1)
    expect(repo.actions).toHaveLength(0)
    expect(content.postStatuses.get("p1")).toBeUndefined()
  })

  it("hides at threshold (3 distinct reporters) and records action", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })

    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })
    await api.report("c2", { targetType: "POST", targetId: "p1", reason: "SPAM" })
    const third = await api.report("c3", { targetType: "POST", targetId: "p1", reason: "SPAM" })

    expect(third).toEqual({ hidden: true })
    expect(content.postStatuses.get("p1")).toBe("HIDDEN")
    expect(repo.actions).toHaveLength(1)
    expect(repo.actions[0]).toMatchObject({ action: "HIDE", reason: "auto", actorClientId: null, targetType: "POST", targetId: "p1" })
  })

  it("hides immediately for SEXUAL reason", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })

    const result = await api.report("c1", { targetType: "COMMENT", targetId: "cm1", reason: "SEXUAL" })

    expect(result).toEqual({ hidden: true })
    expect(content.commentStatuses.get("cm1")).toBe("HIDDEN")
  })

  it("throws AlreadyReportedError on duplicate", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })

    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })
    await expect(api.report("c1", { targetType: "POST", targetId: "p1", reason: "HATE" })).rejects.toBeInstanceOf(AlreadyReportedError)
    expect(repo.reports).toHaveLength(1)
  })

  it("listQueue returns open reports as DTOs", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })

    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM", note: "bad" })
    const queue = await api.listQueue()

    expect(queue).toHaveLength(1)
    expect(queue[0]).toMatchObject({ targetType: "POST", targetId: "p1", reason: "SPAM", note: "bad", status: "OPEN" })
    expect(typeof queue[0].createdAt).toBe("string")
    expect(queue[0].id).toBe("r-1")
  })

  it("applyAction returns null for missing report", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })

    const result = await api.applyAction("admin-1", { reportId: "missing", action: "DISMISS" })

    expect(result).toBeNull()
    expect(repo.actions).toHaveLength(0)
  })

  it("applyAction DISMISS sets report DISMISSED and records DISMISS action", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })
    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })

    const result = await api.applyAction("admin-1", { reportId: "r-1", action: "DISMISS", reason: "ok" })

    expect(result).toMatchObject({ id: "r-1", status: "DISMISSED", reviewedByClientId: "admin-1" })
    expect(result?.reviewedAt).toEqual(expect.any(String))
    expect(repo.actions).toHaveLength(1)
    expect(repo.actions[0]).toMatchObject({
      targetType: "POST",
      targetId: "p1",
      action: "DISMISS",
      reason: "ok",
      actorClientId: "admin-1",
    })
    expect(content.postStatuses.get("p1")).toBeUndefined()
  })

  it("applyAction HIDE hides content, actioned report, records action", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })
    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })

    const result = await api.applyAction("admin-1", { reportId: "r-1", action: "HIDE" })

    expect(result).toMatchObject({ status: "ACTIONED", reviewedByClientId: "admin-1" })
    expect(content.postStatuses.get("p1")).toBe("HIDDEN")
    expect(repo.actions[0]).toMatchObject({ action: "HIDE", actorClientId: "admin-1", reason: null })
  })

  it("applyAction REMOVE removes content and records action", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })
    await api.report("c1", { targetType: "COMMENT", targetId: "cm1", reason: "HATE" })

    const result = await api.applyAction("admin-1", { reportId: "r-1", action: "REMOVE", reason: "policy" })

    expect(result).toMatchObject({ status: "ACTIONED" })
    expect(content.commentStatuses.get("cm1")).toBe("REMOVED")
    expect(repo.actions[0]).toMatchObject({ action: "REMOVE", targetType: "COMMENT", targetId: "cm1", reason: "policy" })
  })

  it("applyAction RESTORE restores content and records action", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })
    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })
    content.postStatuses.set("p1", "HIDDEN")

    const result = await api.applyAction("admin-1", { reportId: "r-1", action: "RESTORE" })

    expect(result).toMatchObject({ status: "ACTIONED" })
    expect(content.postStatuses.get("p1")).toBe("VISIBLE")
    expect(repo.actions[0]).toMatchObject({ action: "RESTORE", targetType: "POST", targetId: "p1" })
  })

  it("applyAction WARN records action without content change", async () => {
    const repo = new InMemoryModerationRepo()
    const content = new InMemoryContentRepo()
    const api = createModerationApi({ repo, content })
    await api.report("c1", { targetType: "POST", targetId: "p1", reason: "SPAM" })

    const result = await api.applyAction("admin-1", { reportId: "r-1", action: "WARN", reason: "first warning" })

    expect(result).toMatchObject({ status: "ACTIONED" })
    expect(content.postStatuses.get("p1")).toBeUndefined()
    expect(content.commentStatuses.size).toBe(0)
    expect(repo.actions[0]).toMatchObject({ action: "WARN", reason: "first warning", actorClientId: "admin-1" })
  })
})
