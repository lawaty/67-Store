/**
 * Serves social profile reads for the authenticated viewer and public profile lookups.
 * Maps domain profiles to public DTOs, never exposing internal identifiers.
 */
import { getProfileByHandle, provisionSocialProfile, type SocialProfile, type SocialProfileRepository } from "@/profiles"
import type { ProfileDto } from "./contracts/profiles"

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

    async getPublicProfile(handle: string): Promise<ProfileDto | null> {
      const profile = await getProfileByHandle({ repo }, handle)
      if (profile === null) return null
      return toProfileDto(profile)
    },
  }
}
