/**
 * `POST /api/content/posts` — authenticated post creation.
 * Body: `{ body: string, mediaUrl?: string | null }`.
 */
import { getContentApi } from "@/api/container"
import { failure } from "@/api/http"
import { contentErrorResponse, jsonOk, readJsonObject, requireSession } from "../shared"

export async function POST(request: Request): Promise<Response> {
  const session = requireSession(request)
  if (session instanceof Response) return session

  const body = await readJsonObject(request)
  if (body instanceof Response) return body

  const rawBody = body.body
  if (typeof rawBody !== "string") {
    return failure("invalid", 400)
  }
  const mediaUrlRaw = body.mediaUrl
  if (mediaUrlRaw !== undefined && mediaUrlRaw !== null && typeof mediaUrlRaw !== "string") {
    return failure("invalid", 400)
  }

  try {
    const post = await getContentApi().createPost(session.clientId, {
      body: rawBody,
      mediaUrl: (mediaUrlRaw as string | null | undefined) ?? undefined,
    })
    return jsonOk(post, 200)
  } catch (error) {
    const mapped = contentErrorResponse(error)
    if (mapped) return mapped
    throw error
  }
}
