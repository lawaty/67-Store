import type { NewSocialProfile, SocialProfile } from "../domain/social-profile"

export interface SocialProfileRepository {
  findByClientId(clientId: string): Promise<SocialProfile | null>
  findByHandle(handle: string): Promise<SocialProfile | null>
  create(profile: NewSocialProfile): Promise<SocialProfile>
}

export class HandleTakenError extends Error {
  readonly name = "HandleTakenError"
}

export class ClientProfileExistsError extends Error {
  readonly name = "ClientProfileExistsError"
}
