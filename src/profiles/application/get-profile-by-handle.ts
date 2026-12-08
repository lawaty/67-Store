/**
 * Reads a social profile by its public handle, hiding hidden profiles.
 */
import { normalizeHandle } from "../domain/handle"
import type { SocialProfile } from "../domain/social-profile"
import type { SocialProfileRepository } from "../ports/social-profile-repository"

export async function getProfileByHandle(
  deps: { repo: SocialProfileRepository },
  handle: string,
): Promise<SocialProfile | null> {
  const normalized = normalizeHandle(handle)
  if (normalized === "") {
    return null
  }
  const profile = await deps.repo.findByHandle(normalized)
  if (profile === null) {
    return null
  }
  if (profile.status === "HIDDEN") {
    return null
  }
  return profile
}
