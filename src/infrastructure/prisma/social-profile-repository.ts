/**
 * Prisma adapter for `SocialProfileRepository`: reads and creates social
 * profiles, mapping unique-constraint violations to domain errors.
 */
import { Prisma, type PrismaClient } from "@prisma/client"
import {
  ClientProfileExistsError,
  HandleTakenError,
} from "@/profiles"
import type { NewSocialProfile, SocialProfile, SocialProfileRepository } from "@/profiles"

function mapInterests(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter((entry): entry is string => typeof entry === "string")
}

function toSocialProfile(row: {
  id: string
  clientId: string
  handle: string
  displayName: string
  bio: string | null
  avatarUrl: string | null
  interests: unknown
  status: "VISIBLE" | "HIDDEN"
  createdAt: Date
  updatedAt: Date
}): SocialProfile {
  return {
    id: row.id,
    clientId: row.clientId,
    handle: row.handle,
    displayName: row.displayName,
    bio: row.bio,
    avatarUrl: row.avatarUrl,
    interests: mapInterests(row.interests),
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function targetIncludes(meta: unknown, field: string): boolean {
  if (typeof meta !== "object" || meta === null) {
    return false
  }
  const target = (meta as { target?: unknown }).target
  if (Array.isArray(target)) {
    return target.includes(field)
  }
  if (typeof target === "string") {
    return target.includes(field)
  }
  return false
}

export function createPrismaSocialProfileRepository(db: PrismaClient): SocialProfileRepository {
  return {
    async findByClientId(clientId) {
      const row = await db.socialProfile.findUnique({ where: { clientId } })
      return row === null ? null : toSocialProfile(row)
    },

    async findByHandle(handle) {
      const row = await db.socialProfile.findUnique({ where: { handle } })
      return row === null ? null : toSocialProfile(row)
    },

    async create(profile) {
      try {
        const row = await db.socialProfile.create({
          data: {
            clientId: profile.clientId,
            handle: profile.handle,
            displayName: profile.displayName,
            bio: profile.bio ?? null,
            avatarUrl: profile.avatarUrl ?? null,
            interests: profile.interests ? [...profile.interests] : undefined,
            status: profile.status,
          },
        })
        return toSocialProfile(row)
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          if (targetIncludes(error.meta, "handle")) {
            throw new HandleTakenError()
          }
          if (targetIncludes(error.meta, "clientId")) {
            throw new ClientProfileExistsError()
          }
        }
        throw error
      }
    },

    async update(clientId, patch) {
      try {
        const row = await db.socialProfile.update({
          where: { clientId },
          data: {
            ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
            ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
            ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}),
            ...(patch.interests !== undefined ? { interests: [...patch.interests] } : {}),
          },
        })
        return toSocialProfile(row)
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return null
        }
        throw error
      }
    },
  }
}
