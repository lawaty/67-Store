/**
 * `GET /api/content/feed?scope=following|all&limit?` — authenticated feed.
 * 400 for invalid scope, 401 unauthenticated.
 */
import { getContentApi } from "@/api/container"
import { failure } from "@/api/http"
import { jsonOk, requireSession } from "../shared"

export async function GET(request: Request): Promise<Response> {
  const session = requireSession(request)
  if (session instanceof Response) return session

  const url = new URL(request.url)
  const scope = url.searchParams.get("scope")
  if (scope !== "following" && scope !== "all") return failure("invalid", 400)

  const rawLimit = url.searchParams.get("limit")
  let limit: number | undefined
  if (rawLimit !== null) {
    const n = Number(rawLimit)
    if (!Number.isInteger(n) || n < 1) return failure("invalid", 400)
    limit = n
  }

  const feed = await getContentApi().listFeed(session.clientId, scope, limit)
  return jsonOk(feed)
}
