import type {
  ModerationActionType,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from "../domain/moderation"

export type ReportRecord = {
  id: string
  reporterClientId: string
  targetType: ReportTargetType
  targetId: string
  reason: ReportReason
  note: string | null
  status: ReportStatus
  reviewedByClientId: string | null
  createdAt: Date
  reviewedAt: Date | null
}

export type ModerationActionRecord = {
  id: string
  targetType: ReportTargetType
  targetId: string
  action: ModerationActionType
  reason: string | null
  actorClientId: string | null
  createdAt: Date
}

export interface ModerationRepository {
  createReport(input: {
    reporterClientId: string
    targetType: ReportTargetType
    targetId: string
    reason: ReportReason
    note?: string | null
  }): Promise<ReportRecord>
  findReportById(id: string): Promise<ReportRecord | null>
  countDistinctReporters(targetType: ReportTargetType, targetId: string): Promise<number>
  listOpenReports(): Promise<ReportRecord[]>
  setReportStatus(
    id: string,
    status: ReportStatus,
    reviewedByClientId?: string | null,
    reviewedAt?: Date | null,
  ): Promise<ReportRecord | null>
  createAction(input: {
    targetType: ReportTargetType
    targetId: string
    action: ModerationActionType
    reason?: string | null
    actorClientId: string | null
  }): Promise<ModerationActionRecord>
  listActions(targetType: ReportTargetType, targetId: string): Promise<ModerationActionRecord[]>
}

export class AlreadyReportedError extends Error {
  readonly name = "AlreadyReportedError"
}
