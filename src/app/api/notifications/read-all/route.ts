/**
 * `POST /api/notifications/read-all` — marks all notifications as read for the
 * authenticated client and returns `{ count }` of rows updated.
 */
import { sessionFromRequest } from "@/api/auth"
import { getNotificationsApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function POST(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const count = await getNotificationsApi().markAllRead(session.clientId)
  return json({ count })
}
