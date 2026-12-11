/**
 * `GET /api/profiles/[handle]/posts` — public author wall.
 * Hidden/unknown profiles return 404.
 */
import { getContentApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function GET(
  request: Request,
  context: { params: Promise<{ handle: string }> },
): Promise<Response> {
  const { handle } = await context.params

  const url = new URL(request.url)
  const rawLimit = url.searchParams.get("limit")
  let limit: number | undefined
  if (rawLimit !== null) {
    const n = Number(rawLimit)
    if (!Number.isInteger(n) || n < 1) return failure("invalid", 400)
    limit = n
  }

  const feed = await getContentApi().listAuthorPosts(handle, limit)
  return feed === null ? failure("not_found", 404) : json(feed)
}
