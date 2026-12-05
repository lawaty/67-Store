export const AVATAR_ICONS = ["sparkles", "bolt", "flame", "gem", "shield", "star", "globe", "gift", "coins", "tag", "chat", "card"] as const
export type AvatarIcon = (typeof AVATAR_ICONS)[number]

export const AVATAR_TONES = ["sky", "jade", "gold", "ember"] as const
export type AvatarTone = (typeof AVATAR_TONES)[number]

export type AvatarOption = { readonly id: string; readonly icon: AvatarIcon; readonly tone: AvatarTone }

export const AVATARS: readonly AvatarOption[] = [
  { id: "spark", icon: "sparkles", tone: "gold" },
  { id: "bolt", icon: "bolt", tone: "sky" },
  { id: "flame", icon: "flame", tone: "ember" },
  { id: "gem", icon: "gem", tone: "jade" },
  { id: "shield", icon: "shield", tone: "ember" },
  { id: "star", icon: "star", tone: "gold" },
  { id: "globe", icon: "globe", tone: "jade" },
  { id: "gift", icon: "gift", tone: "sky" },
  { id: "coins", icon: "coins", tone: "gold" },
  { id: "tag", icon: "tag", tone: "jade" },
  { id: "chat", icon: "chat", tone: "sky" },
  { id: "card", icon: "card", tone: "ember" },
]

export function findAvatar(id: string | null | undefined): AvatarOption | null {
  return AVATARS.find((avatar) => avatar.id === id) ?? null
}
