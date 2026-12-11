/**
 * `GET /api/notifications` — lists the authenticated client's notifications
 * (newest first). Optional `?limit=` query param.
 */
import { sessionFromRequest } from "@/api/auth"
import { getNotificationsApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const url = new URL(request.url)
  const rawLimit = url.searchParams.get("limit")
  let limit: number | undefined
  if (rawLimit !== null) {
    const n = Number(rawLimit)
    if (!Number.isInteger(n) || n < 1) return failure("invalid", 400)
    limit = n
  }

  const items = await getNotificationsApi().list(session.clientId, limit)
  return json(items)
}
