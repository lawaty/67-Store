/**
 * Updates a social profile's editable fields after validation.
 * No handle changes. Returns null when the profile does not exist.
 */
import type { SocialProfile } from "../domain/social-profile"
import type { SocialProfilePatch, SocialProfileRepository } from "../ports/social-profile-repository"

export class ProfileValidationError extends Error {
  readonly name = "ProfileValidationError"
}

export type UpdateProfilePatch = {
  displayName?: string
  bio?: string | null
  avatarUrl?: string | null
  interests?: readonly string[]
}

function validateDisplayName(value: string): string {
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > 64) {
    throw new ProfileValidationError("displayName must be a non-empty string of at most 64 characters")
  }
  return trimmed
}

function validateBio(value: string | null): string | null {
  if (value === null) return null
  const trimmed = value.trim()
  if (trimmed.length > 500) {
    throw new ProfileValidationError("bio must be at most 500 characters")
  }
  return trimmed.length === 0 ? null : trimmed
}

function validateAvatarUrl(value: string | null): string | null {
  if (value === null) return null
  const trimmed = value.trim()
  if (trimmed.length > 512) {
    throw new ProfileValidationError("avatarUrl must be at most 512 characters")
  }
  return trimmed.length === 0 ? null : trimmed
}

function validateInterests(values: readonly string[]): string[] {
  if (values.length > 10) {
    throw new ProfileValidationError("interests must have at most 10 items")
  }
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    const trimmed = value.trim()
    if (trimmed.length === 0 || trimmed.length > 32) {
      throw new ProfileValidationError("each interest must be a non-empty string of at most 32 characters")
    }
    if (seen.has(trimmed)) {
      throw new ProfileValidationError("interests must be unique")
    }
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

function hasAnyField(patch: UpdateProfilePatch): boolean {
  return (
    patch.displayName !== undefined ||
    patch.bio !== undefined ||
    patch.avatarUrl !== undefined ||
    patch.interests !== undefined
  )
}

export async function updateProfile(
  deps: { repo: SocialProfileRepository },
  input: { clientId: string; patch: UpdateProfilePatch },
): Promise<SocialProfile | null> {
  if (!hasAnyField(input.patch)) {
    return deps.repo.findByClientId(input.clientId)
  }

  const normalized: SocialProfilePatch = {}
  if (input.patch.displayName !== undefined) {
    normalized.displayName = validateDisplayName(input.patch.displayName)
  }
  if (input.patch.bio !== undefined) {
    normalized.bio = validateBio(input.patch.bio)
  }
  if (input.patch.avatarUrl !== undefined) {
    normalized.avatarUrl = validateAvatarUrl(input.patch.avatarUrl)
  }
  if (input.patch.interests !== undefined) {
    normalized.interests = validateInterests(input.patch.interests)
  }

  return deps.repo.update(input.clientId, normalized)
}
