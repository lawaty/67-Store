/** The kind of thing a report targets. */
export type ReportTargetType = "POST" | "COMMENT" | "PROFILE"

/** Why the reporter flagged the target. */
export type ReportReason =
  | "HARASSMENT"
  | "HATE"
  | "SPAM"
  | "SEXUAL"
  | "VIOLENCE"
  | "SELF_HARM"
  | "OTHER"

/** Review state of a report. */
export type ReportStatus = "OPEN" | "DISMISSED" | "ACTIONED"

/** The enforcement or review action recorded against a target. */
export type ModerationActionType =
  | "DISMISS"
  | "HIDE"
  | "REMOVE"
  | "RESTORE"
  | "SUSPEND"
  | "WARN"

/** Number of distinct reporters that triggers automatic hiding for non-immediate reasons. */
export const AUTO_HIDE_THRESHOLD = 3

/** Reasons that trigger automatic hiding on the first report. */
export const IMMEDIATE_HIDE_REASONS: ReadonlySet<ReportReason> = new Set<ReportReason>([
  "SEXUAL",
  "SELF_HARM",
])

/**
 * Decides whether a target should be hidden automatically: true when the reason
 * is severe enough to hide immediately, or when enough distinct people reported it.
 */
export function shouldAutoHide(input: {
  distinctReporters: number
  reason: ReportReason
}): boolean {
  return (
    IMMEDIATE_HIDE_REASONS.has(input.reason) ||
    input.distinctReporters >= AUTO_HIDE_THRESHOLD
  )
}
