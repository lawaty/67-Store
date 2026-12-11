/**
 * Serves social profile reads/updates for the authenticated viewer and public profile lookups.
 * Maps domain profiles to public DTOs, never exposing internal identifiers.
 */
import {
  getProfileByHandle,
  provisionSocialProfile,
  updateProfile,
  type SocialProfile,
  type SocialProfileRepository,
  type UpdateProfilePatch,
} from "@/profiles"
import type { ProfileDto } from "./contracts/profiles"

export { ProfileValidationError } from "@/profiles"

function toProfileDto(profile: SocialProfile): ProfileDto {
  return {
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    interests: [...profile.interests],
    status: profile.status,
  }
}

export function createProfilesApi({ repo }: { repo: SocialProfileRepository }) {
  return {
    async getMyProfile(input: { clientId: string; username: string }): Promise<ProfileDto> {
      const profile = await provisionSocialProfile({ repo }, input)
      return toProfileDto(profile)
    },

    async updateProfile(input: { clientId: string; patch: UpdateProfilePatch }): Promise<ProfileDto | null> {
      const profile = await updateProfile({ repo }, input)
      if (profile === null) return null
      return toProfileDto(profile)
    },

    async getPublicProfile(handle: string): Promise<ProfileDto | null> {
      const profile = await getProfileByHandle({ repo }, handle)
      if (profile === null) return null
      return toProfileDto(profile)
    },
  }
}
