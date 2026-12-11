/**
 * `GET /api/graph/followers?handle=...` — public followers list.
 * 400 missing handle, 404 unknown profile, 200 list of { handle, displayName }.
 */
import { getGraphApi } from "@/api/container"
import { UnknownProfileError } from "@/api/graph"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  const handle = new URL(request.url).searchParams.get("handle")
  if (handle === null || handle === "") return failure("invalid", 400)
  try {
    const list = await getGraphApi().followers(handle)
    return json(list, 200)
  } catch (error) {
    if (error instanceof UnknownProfileError) return failure("not_found", 404)
    throw error
  }
}
