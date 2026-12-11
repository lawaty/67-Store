/**
 * `POST /api/moderation/reports/[id]/action` — applies an admin moderation action.
 * Requires the admin cookie. Returns 404 when the report does not exist.
 */
import { getModerationApi } from "@/api/container"
import { isAdminRequest, sessionFromRequest } from "@/api/auth"
import { failure, json } from "@/api/http"
import type { ModerationActionTypeDto } from "@/api/moderation"

const ACTIONS = new Set<ModerationActionTypeDto>(["DISMISS", "HIDE", "REMOVE", "RESTORE", "WARN"])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function parseBody(value: unknown): { action: ModerationActionTypeDto; reason?: string | null } | null {
  if (!isRecord(value)) return null
  const { action, reason } = value
  if (typeof action !== "string" || !ACTIONS.has(action as ModerationActionTypeDto)) return null
  if (reason !== undefined && reason !== null && typeof reason !== "string") return null
  const trimmedReason = typeof reason === "string" ? reason.trim() : reason
  return {
    action: action as ModerationActionTypeDto,
    ...(trimmedReason === undefined ? {} : { reason: trimmedReason === "" ? null : trimmedReason }),
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return failure("invalid_body", 400)
  }

  const input = parseBody(body)
  if (input === null) return failure("invalid_action", 400)

  const { id } = await context.params
  const session = sessionFromRequest(request)
  const actorClientId = session?.clientId ?? "admin"

  const result = await getModerationApi().applyAction(actorClientId, {
    reportId: id,
    action: input.action,
    ...(input.reason === undefined ? {} : { reason: input.reason }),
  })

  if (result === null) return failure("not_found", 404)
  return json(result)
}
