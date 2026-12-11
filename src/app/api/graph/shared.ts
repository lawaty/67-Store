/**
 * Shared helpers for graph mutation routes: authenticate, parse target handle,
 * and map domain errors to HTTP responses.
 */
import { sessionFromRequest } from "@/api/auth"
import { failure, json } from "@/api/http"
import { UnknownProfileError, BlockedRelationshipError, SelfEdgeError } from "@/api/graph"

export type GraphMutation = (actorClientId: string, targetHandle: string) => Promise<unknown>

export async function handleGraphMutation(request: Request, mutate: GraphMutation): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const body = (await request.json().catch(() => null)) as unknown
  if (body === null || typeof body !== "object" || Array.isArray(body)) return failure("invalid", 400)
  const raw = body as Record<string, unknown>
  if (typeof raw.targetHandle !== "string") return failure("invalid", 400)

  try {
    const result = await mutate(session.clientId, raw.targetHandle)
    return json(result, 200)
  } catch (error) {
    if (error instanceof UnknownProfileError) return failure("not_found", 404)
    if (error instanceof BlockedRelationshipError) return failure("blocked", 409)
    if (error instanceof SelfEdgeError) return failure("invalid", 400)
    throw error
  }
}
