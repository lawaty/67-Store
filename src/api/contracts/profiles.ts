/**
 * Defines the public API boundary shape for social profiles.
 * Exposes only public-facing fields; internal ids and client linkage are never included.
 */
export type ProfileStatusDto = "VISIBLE" | "HIDDEN"

export type ProfileDto = {
  readonly handle: string
  readonly displayName: string
  readonly bio: string | null
  readonly avatarUrl: string | null
  readonly interests: readonly string[]
  readonly status: ProfileStatusDto
}
