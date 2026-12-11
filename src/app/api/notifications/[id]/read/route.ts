/**
 * `POST /api/notifications/[id]/read` — marks one notification as read.
 * Returns 404 when the notification is not the caller's (or missing).
 */
import { sessionFromRequest } from "@/api/auth"
import { getNotificationsApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const { id } = await context.params
  const result = await getNotificationsApi().markRead(id, session.clientId)
  if (result === null) return failure("not_found", 404)
  return json({})
}
