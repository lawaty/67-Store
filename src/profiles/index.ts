/**
 * Profiles bounded context: identity/profile data and public-facing profile rules.
 */
export { provisionSocialProfile } from "./application/provision-social-profile"
export { getProfileByHandle } from "./application/get-profile-by-handle"
export { ProfileValidationError, updateProfile } from "./application/update-profile"
export type { UpdateProfilePatch } from "./application/update-profile"
export type { NewSocialProfile, SocialProfile } from "./domain/social-profile"
export { ClientProfileExistsError, HandleTakenError } from "./ports/social-profile-repository"
export type { SocialProfilePatch, SocialProfileRepository } from "./ports/social-profile-repository"
