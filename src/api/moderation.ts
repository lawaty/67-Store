/**
 * Serves moderation report submission for the authenticated viewer and a simple
 * open-queue read. Maps domain errors to HTTP-level outcomes at the route layer
 * by rethrowing typed errors.
 */
import {
  AlreadyReportedError,
  reportTarget,
  type ModerationContentPort,
  type ModerationRepository,
  type ReportReason,
  type ReportTargetType,
} from "@/moderation"
import { setContentStatus } from "@/content"
import type { ContentRepository } from "@/content"

export type ReportInput = {
  targetType: ReportTargetType
  targetId: string
  reason: ReportReason
  note?: string | null
}

export type ReportDto = {
  hidden: boolean
}

export type QueueItemDto = {
  id: string
  targetType: ReportTargetType
  targetId: string
  reason: ReportReason
  note: string | null
  status: string
  createdAt: string
}

export type ModerationActionTypeDto = "DISMISS" | "HIDE" | "REMOVE" | "RESTORE" | "WARN"

export type ApplyActionInput = {
  reportId: string
  action: ModerationActionTypeDto
  reason?: string | null
}

export type ActionResultDto = {
  id: string
  targetType: ReportTargetType
  targetId: string
  status: string
  reviewedByClientId: string | null
  reviewedAt: string | null
}

export function createModerationApi({
  repo,
  content,
}: {
  repo: ModerationRepository
  content: ContentRepository
}) {
  const contentPort: ModerationContentPort = {
    async setContentStatus(input) {
      await setContentStatus({ repo: content }, input)
    },
  }

  return {
    async report(actorClientId: string, input: ReportInput): Promise<ReportDto> {
      const result = await reportTarget({ repo, content: contentPort }, {
        reporterClientId: actorClientId,
        targetType: input.targetType,
        targetId: input.targetId,
        reason: input.reason,
        note: input.note,
      })
      return { hidden: result.hidden }
    },

    async listQueue(): Promise<QueueItemDto[]> {
      const reports = await repo.listOpenReports()
      return reports.map((r) => ({
        id: r.id,
        targetType: r.targetType,
        targetId: r.targetId,
        reason: r.reason,
        note: r.note,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      }))
    },

    async applyAction(actorClientId: string, input: ApplyActionInput): Promise<ActionResultDto | null> {
      const report = await repo.findReportById(input.reportId)
      if (!report) return null

      const reviewedAt = new Date()
      const reportStatus = input.action === "DISMISS" ? "DISMISSED" : "ACTIONED"

      if (input.action === "HIDE" || input.action === "REMOVE") {
        if (report.targetType === "POST" || report.targetType === "COMMENT") {
          await contentPort.setContentStatus({
            targetType: report.targetType,
            targetId: report.targetId,
            status: input.action === "HIDE" ? "HIDDEN" : "REMOVED",
          })
        }
      } else if (input.action === "RESTORE") {
        if (report.targetType === "POST" || report.targetType === "COMMENT") {
          await contentPort.setContentStatus({
            targetType: report.targetType,
            targetId: report.targetId,
            status: "VISIBLE",
          })
        }
      }

      await repo.createAction({
        targetType: report.targetType,
        targetId: report.targetId,
        action: input.action,
        reason: input.reason ?? null,
        actorClientId,
      })

      const updated = await repo.setReportStatus(report.id, reportStatus, actorClientId, reviewedAt)
      const result = updated ?? { ...report, status: reportStatus, reviewedByClientId: actorClientId, reviewedAt }
      return {
        id: result.id,
        targetType: result.targetType,
        targetId: result.targetId,
        status: result.status,
        reviewedByClientId: result.reviewedByClientId,
        reviewedAt: result.reviewedAt ? result.reviewedAt.toISOString() : null,
      }
    },
  }
}

export { AlreadyReportedError }
export type { ReportReason, ReportTargetType }
