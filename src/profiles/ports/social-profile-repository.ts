import type { NewSocialProfile, SocialProfile } from "../domain/social-profile"

export type SocialProfilePatch = {
  displayName?: string
  bio?: string | null
  avatarUrl?: string | null
  interests?: readonly string[]
}

export interface SocialProfileRepository {
  findByClientId(clientId: string): Promise<SocialProfile | null>
  findByHandle(handle: string): Promise<SocialProfile | null>
  create(profile: NewSocialProfile): Promise<SocialProfile>
  update(clientId: string, patch: SocialProfilePatch): Promise<SocialProfile | null>
}

export class HandleTakenError extends Error {
  readonly name = "HandleTakenError"
}

export class ClientProfileExistsError extends Error {
  readonly name = "ClientProfileExistsError"
}
