/**
 * `GET /api/content/posts/[id]` — public post read. 404 when missing.
 */
import { getContentApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params
  const post = await getContentApi().getPost(id)
  if (post === null) return failure("not_found", 404)
  return json(post)
}
