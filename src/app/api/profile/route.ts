/**
 * `GET /api/profile` — returns the authenticated viewer's social profile.
 * Requires a session; no session/client returns 401 in the API error shape.
 */
import { sessionFromRequest } from "@/api/auth"
import { getContainer, getProfilesApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const c = getContainer()
  const account = await c.accounts.findById(session.accountId)
  if (account === null) return failure("unauthorized", 401)

  const profile = await getProfilesApi().getMyProfile({ clientId: session.clientId, username: account.username })
  return json(profile)
}
