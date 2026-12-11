/**
 * `POST /api/content/comments/[id]/reactions` — authenticated add reaction.
 * `DELETE /api/content/comments/[id]/reactions` — authenticated remove reaction.
 */
import { getContentApi } from "@/api/container"
import { contentErrorResponse, jsonOk, requireSession } from "../../../shared"
import { failure } from "@/api/http"

async function readOptionalKind(request: Request): Promise<string | undefined | Response> {
  const raw = (await request.text()).trim()
  if (raw.length === 0) return undefined
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return failure("invalid", 400)
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) return failure("invalid", 400)
  const body = parsed as Record<string, unknown>
  if (!("kind" in body) || body.kind === undefined) return undefined
  if (typeof body.kind !== "string") return failure("invalid", 400)
  return body.kind
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = requireSession(request)
  if (session instanceof Response) return session
  const { id } = await context.params

  const kind = await readOptionalKind(request)
  if (kind instanceof Response) return kind

  try {
    const reaction = await getContentApi().addReaction(
      session.clientId,
      { commentId: id, ...(kind ? { kind } : {}) } as { commentId: string; kind?: string },
    )
    return jsonOk(reaction, 200)
  } catch (error) {
    const mapped = contentErrorResponse(error)
    if (mapped) return mapped
    throw error
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = requireSession(request)
  if (session instanceof Response) return session
  const { id } = await context.params

  const kind = await readOptionalKind(request)
  if (kind instanceof Response) return kind

  try {
    await getContentApi().removeReaction(
      session.clientId,
      { commentId: id, ...(kind ? { kind } : {}) } as { commentId: string; kind?: string },
    )
    return jsonOk({}, 200)
  } catch (error) {
    const mapped = contentErrorResponse(error)
    if (mapped) return mapped
    throw error
  }
}
