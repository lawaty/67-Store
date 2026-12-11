import type { ReportReason, ReportTargetType } from "@/moderation/domain/moderation"
import { shouldAutoHide } from "@/moderation/domain/moderation"
import type { ModerationRepository } from "@/moderation/ports/moderation-repository"

export type ReportableContentStatus = "VISIBLE" | "HIDDEN" | "REMOVED"

export type ReportableTargetType = "POST" | "COMMENT"

export interface ModerationContentPort {
  setContentStatus(input: {
    targetType: ReportableTargetType
    targetId: string
    status: ReportableContentStatus
  }): Promise<void>
}

export type ReportTargetInput = {
  reporterClientId: string
  targetType: ReportTargetType
  targetId: string
  reason: ReportReason
  note?: string | null
}

export type ReportTargetResult = {
  reportId: string
  hidden: boolean
}

/**
 * Records a report and auto-hides POST/COMMENT targets when the threshold or an
 * immediate-severity reason is reached. PROFILE targets are recorded but never
 * auto-hidden by this unit. System auto-hide actions are recorded with a null actor.
 */
export async function reportTarget(
  deps: {
    repo: ModerationRepository
    content: ModerationContentPort
  },
  input: ReportTargetInput,
): Promise<ReportTargetResult> {
  const report = await deps.repo.createReport({
    reporterClientId: input.reporterClientId,
    targetType: input.targetType,
    targetId: input.targetId,
    reason: input.reason,
    note: input.note,
  })

  const distinct = await deps.repo.countDistinctReporters(input.targetType, input.targetId)
  const shouldHide = shouldAutoHide({ distinctReporters: distinct, reason: input.reason })

  if (shouldHide && (input.targetType === "POST" || input.targetType === "COMMENT")) {
    await deps.content.setContentStatus({
      targetType: input.targetType,
      targetId: input.targetId,
      status: "HIDDEN",
    })
    await deps.repo.createAction({
      targetType: input.targetType,
      targetId: input.targetId,
      action: "HIDE",
      reason: "auto",
      actorClientId: null,
    })
    return { reportId: report.id, hidden: true }
  }

  return { reportId: report.id, hidden: false }
}
