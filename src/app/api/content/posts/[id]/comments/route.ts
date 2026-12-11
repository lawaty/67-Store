/**
 * `GET /api/content/posts/[id]/comments` — public comment list.
 * `POST /api/content/posts/[id]/comments` — authenticated comment creation.
 * Body: `{ body: string }`.
 */
import { getContentApi } from "@/api/container"
import { contentErrorResponse, jsonOk, readJsonObject, requireSession } from "../../../shared"
import { failure } from "@/api/http"

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params
  // Ensure post exists? The list is empty for unknown posts, but spec says 404 for missing post on GET.
  const post = await getContentApi().getPost(id)
  if (post === null) return failure("not_found", 404)
  const comments = await getContentApi().listComments(id)
  return jsonOk(comments)
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = requireSession(request)
  if (session instanceof Response) return session

  const { id } = await context.params
  const body = await readJsonObject(request)
  if (body instanceof Response) return body

  const rawBody = body.body
  if (typeof rawBody !== "string") return failure("invalid", 400)

  try {
    const comment = await getContentApi().createComment(session.clientId, { postId: id, body: rawBody })
    return jsonOk(comment, 200)
  } catch (error) {
    const mapped = contentErrorResponse(error)
    if (mapped) return mapped
    throw error
  }
}
