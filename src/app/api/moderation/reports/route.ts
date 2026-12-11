/**
 * `POST /api/moderation/reports` — submits a moderation report for a target.
 * Requires an authenticated session. Returns 200 { hidden } on success.
 */
import { sessionFromRequest } from "@/api/auth"
import { getModerationApi } from "@/api/container"
import { AlreadyReportedError } from "@/api/moderation"
import { failure, json } from "@/api/http"
import type { ReportReason, ReportTargetType } from "@/api/moderation"

const TARGET_TYPES = new Set<ReportTargetType>(["POST", "COMMENT", "PROFILE"])
const REASONS = new Set<ReportReason>([
  "HARASSMENT",
  "HATE",
  "SPAM",
  "SEXUAL",
  "VIOLENCE",
  "SELF_HARM",
  "OTHER",
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function parseBody(value: unknown): { targetType: ReportTargetType; targetId: string; reason: ReportReason; note?: string } | null {
  if (!isRecord(value)) return null
  const { targetType, targetId, reason, note } = value
  if (typeof targetType !== "string" || !TARGET_TYPES.has(targetType as ReportTargetType)) return null
  if (typeof targetId !== "string" || targetId.trim() === "") return null
  if (typeof reason !== "string" || !REASONS.has(reason as ReportReason)) return null
  if (note !== undefined && typeof note !== "string") return null
  const trimmedNote = typeof note === "string" ? note.trim() : undefined
  return {
    targetType: targetType as ReportTargetType,
    targetId: targetId.trim(),
    reason: reason as ReportReason,
    ...(trimmedNote ? { note: trimmedNote } : {}),
  }
}

export async function POST(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return failure("invalid_body", 400)
  }

  const input = parseBody(body)
  if (input === null) return failure("invalid_body", 400)

  try {
    const result = await getModerationApi().report(session.clientId, input)
    return json(result)
  } catch (error) {
    if (error instanceof AlreadyReportedError) return failure("already_reported", 409)
    throw error
  }
}
