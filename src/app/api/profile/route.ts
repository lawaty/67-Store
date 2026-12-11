/**
 * `GET /api/profile` — returns the authenticated viewer's social profile.
 * `PATCH /api/profile` — updates editable profile fields for the authenticated viewer.
 * Requires a session; no session/client returns 401 in the API error shape.
 */
import { ProfileValidationError } from "@/api/profiles"
import { sessionFromRequest } from "@/api/auth"
import { getContainer, getProfilesApi } from "@/api/container"
import { failure, json } from "@/api/http"

type PatchBody = {
  displayName?: unknown
  bio?: unknown
  avatarUrl?: unknown
  interests?: unknown
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string")
}

function parsePatchBody(body: unknown): { displayName?: string; bio?: string | null; avatarUrl?: string | null; interests?: string[] } | "invalid" {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return "invalid"
  }
  const b = body as PatchBody
  const patch: { displayName?: string; bio?: string | null; avatarUrl?: string | null; interests?: string[] } = {}

  if ("displayName" in b) {
    if (typeof b.displayName !== "string") return "invalid"
    patch.displayName = b.displayName
  }
  if ("bio" in b) {
    if (b.bio !== null && typeof b.bio !== "string") return "invalid"
    patch.bio = b.bio
  }
  if ("avatarUrl" in b) {
    if (b.avatarUrl !== null && typeof b.avatarUrl !== "string") return "invalid"
    patch.avatarUrl = b.avatarUrl
  }
  if ("interests" in b) {
    if (!isStringArray(b.interests)) return "invalid"
    patch.interests = b.interests
  }

  // Reject unknown keys to keep body shape strict.
  for (const key of Object.keys(b)) {
    if (key !== "displayName" && key !== "bio" && key !== "avatarUrl" && key !== "interests") {
      return "invalid"
    }
  }

  return patch
}

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const c = getContainer()
  const account = await c.accounts.findById(session.accountId)
  if (account === null) return failure("unauthorized", 401)

  const profile = await getProfilesApi().getMyProfile({ clientId: session.clientId, username: account.username })
  return json(profile)
}

export async function PATCH(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const c = getContainer()
  const account = await c.accounts.findById(session.accountId)
  if (account === null) return failure("unauthorized", 401)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return failure("invalid_body", 400)
  }

  const patch = parsePatchBody(body)
  if (patch === "invalid") return failure("invalid_body", 400)

  try {
    const profile = await getProfilesApi().updateProfile({ clientId: session.clientId, patch })
    if (profile === null) return failure("not_found", 404)
    return json(profile)
  } catch (error) {
    if (error instanceof ProfileValidationError) {
      return failure("invalid_body", 400)
    }
    throw error
  }
}
