/**
 * Profiles bounded context: identity/profile data and public-facing profile rules.
 */
export { provisionSocialProfile } from "./application/provision-social-profile"
export { getProfileByHandle } from "./application/get-profile-by-handle"
export type { NewSocialProfile, SocialProfile } from "./domain/social-profile"
export { ClientProfileExistsError, HandleTakenError } from "./ports/social-profile-repository"
export type { SocialProfileRepository } from "./ports/social-profile-repository"
