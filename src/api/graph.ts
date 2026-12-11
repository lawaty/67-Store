/**
 * Serves graph mutations and public follower/following reads.
 * Resolves target handles to profiles (never exposing internal ids) and
 * delegates edge mutations to the graph domain services.
 */
import { BlockedRelationshipError, SelfEdgeError, block, follow, listFollowers, listFollowing, mute, unblock, unfollow, unmute } from "@/graph"
import type { GraphRepository } from "@/graph"
import type { SocialProfile } from "@/profiles"

export class UnknownProfileError extends Error {
  readonly name = "UnknownProfileError"

  constructor(handle: string) {
    super(`unknown profile: ${handle}`)
  }
}

export type GraphProfiles = {
  findByHandle(handle: string): Promise<SocialProfile | null>
  findByClientId(clientId: string): Promise<SocialProfile | null>
}

type PublicProfileRef = { handle: string; displayName: string }

async function resolveTarget(profiles: GraphProfiles, handle: string): Promise<SocialProfile> {
  const profile = await profiles.findByHandle(handle)
  if (profile === null) throw new UnknownProfileError(handle)
  return profile
}

async function mapClientIdsToProfiles(profiles: GraphProfiles, clientIds: readonly string[]): Promise<PublicProfileRef[]> {
  const out: PublicProfileRef[] = []
  for (const clientId of clientIds) {
    const profile = await profiles.findByClientId(clientId)
    if (profile === null) continue
    out.push({ handle: profile.handle, displayName: profile.displayName })
  }
  return out
}

export function createGraphApi({
  repo,
  profiles,
  notify,
}: {
  repo: GraphRepository
  profiles: GraphProfiles
  notify?: { createNotification(input: { recipientClientId: string; actorClientId: string; type: "NEW_FOLLOWER"; targetType: "PROFILE"; targetId: string }): Promise<unknown> }
}) {
  return {
    async follow(actorClientId: string, targetHandle: string): Promise<{ created: boolean }> {
      const target = await resolveTarget(profiles, targetHandle)
      const result = await follow({ repo }, { actorId: actorClientId, targetId: target.clientId })
      if (result.created && notify) {
        await notify.createNotification({
          recipientClientId: target.clientId,
          actorClientId,
          type: "NEW_FOLLOWER",
          targetType: "PROFILE",
          targetId: target.clientId,
        })
      }
      return result
    },

    async unfollow(actorClientId: string, targetHandle: string): Promise<Record<string, never>> {
      const target = await resolveTarget(profiles, targetHandle)
      await unfollow({ repo }, { actorId: actorClientId, targetId: target.clientId })
      return {}
    },

    async block(actorClientId: string, targetHandle: string): Promise<Record<string, never>> {
      const target = await resolveTarget(profiles, targetHandle)
      await block({ repo }, { actorId: actorClientId, targetId: target.clientId })
      return {}
    },

    async unblock(actorClientId: string, targetHandle: string): Promise<Record<string, never>> {
      const target = await resolveTarget(profiles, targetHandle)
      await unblock({ repo }, { actorId: actorClientId, targetId: target.clientId })
      return {}
    },

    async mute(actorClientId: string, targetHandle: string): Promise<Record<string, never>> {
      const target = await resolveTarget(profiles, targetHandle)
      await mute({ repo }, { actorId: actorClientId, targetId: target.clientId })
      return {}
    },

    async unmute(actorClientId: string, targetHandle: string): Promise<Record<string, never>> {
      const target = await resolveTarget(profiles, targetHandle)
      await unmute({ repo }, { actorId: actorClientId, targetId: target.clientId })
      return {}
    },

    async followers(handle: string): Promise<PublicProfileRef[]> {
      const target = await resolveTarget(profiles, handle)
      const ids = await listFollowers({ repo }, target.clientId)
      return mapClientIdsToProfiles(profiles, ids)
    },

    async following(handle: string): Promise<PublicProfileRef[]> {
      const target = await resolveTarget(profiles, handle)
      const ids = await listFollowing({ repo }, target.clientId)
      return mapClientIdsToProfiles(profiles, ids)
    },
  }
}

export { BlockedRelationshipError, SelfEdgeError }
