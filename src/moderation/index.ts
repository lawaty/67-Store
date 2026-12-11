/**
 * Moderation bounded context: reports, reviews, and enforcement actions.
 */
export {
  AUTO_HIDE_THRESHOLD,
  IMMEDIATE_HIDE_REASONS,
  shouldAutoHide,
} from "./domain/moderation"
export type {
  ModerationActionType,
  ReportReason,
  ReportStatus,
  ReportTargetType,
} from "./domain/moderation"
export { AlreadyReportedError } from "./ports/moderation-repository"
export type {
  ModerationActionRecord,
  ModerationRepository,
  ReportRecord,
} from "./ports/moderation-repository"
export { reportTarget } from "./application/report-target"
export type {
  ModerationContentPort,
  ReportTargetInput,
  ReportTargetResult,
} from "./application/report-target"
