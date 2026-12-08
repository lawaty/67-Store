export type SocialProfileStatus = "VISIBLE" | "HIDDEN"

export type SocialProfile = {
  id: string
  clientId: string
  handle: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  interests: readonly string[]
  status: SocialProfileStatus
  createdAt: Date
  updatedAt: Date
}

export type NewSocialProfile = {
  clientId: string
  handle: string
  displayName: string
  bio?: string | null
  avatarUrl?: string | null
  interests?: readonly string[]
  status?: SocialProfileStatus
}
