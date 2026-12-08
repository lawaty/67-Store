/**
 * `GET /api/profiles/[handle]` — public social profile lookup by handle.
 * Hidden/unknown profiles return 404.
 */
import { getProfilesApi } from "@/api/container"
import { failure, json } from "@/api/http"

export async function GET(
  _request: Request,
  context: { params: Promise<{ handle: string }> },
): Promise<Response> {
  const { handle } = await context.params
  const profile = await getProfilesApi().getPublicProfile(handle)
  return profile === null ? failure("not_found", 404) : json(profile)
}
