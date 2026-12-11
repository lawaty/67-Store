/**
 * Shared helpers for content routes: auth guard and domain-error mapping.
 */
import { sessionFromRequest } from "@/api/auth"
import { failure, json } from "@/api/http"
import {
  ContentStatusError,
  ContentValidationError,
  PostNotFoundError,
  RateLimitError,
} from "@/api/content"

export function requireSession(request: Request): { accountId: string; clientId: string } | Response {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)
  return session
}

export function contentErrorResponse(error: unknown): Response | null {
  if (error instanceof ContentValidationError || error instanceof ContentStatusError) {
    return failure("invalid", 400)
  }
  if (error instanceof PostNotFoundError) {
    return failure("not_found", 404)
  }
  if (error instanceof RateLimitError) {
    return failure("rate_limited", 429)
  }
  return null
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown> | Response> {
  const body = (await request.json().catch(() => null)) as unknown
  if (body === null || typeof body !== "object" || Array.isArray(body)) return failure("invalid", 400)
  return body as Record<string, unknown>
}

export function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null
}

export function jsonOk(data: unknown, status = 200): Response {
  return json(data, status)
}
