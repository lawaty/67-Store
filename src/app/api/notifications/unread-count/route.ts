/**
 * `GET /api/notifications/unread-count` — returns `{ count }` of unread
 * notifications for the authenticated client.
 */
import { sessionFromRequest } from "@/api/auth"
import { getNotificationsApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const count = await getNotificationsApi().unreadCount(session.clientId)
  return json({ count })
}
