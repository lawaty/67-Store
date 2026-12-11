import { describe, expect, it } from "vitest"
import type { BlockEdge, GraphRepository, MuteEdge } from "@/graph"
import type { SocialProfile } from "@/profiles"
import { createGraphApi, UnknownProfileError } from "./graph"

class InMemoryGraphRepo implements GraphRepository {
  readonly follows: { followerId: string; followeeId: string }[] = []
  readonly blocks: { blockerId: string; blockedId: string }[] = []
  readonly mutes: { muterId: string; mutedId: string }[] = []

  async follow(followerId: string, followeeId: string): Promise<void> {
    if (!(await this.isFollowing(followerId, followeeId))) {
      this.follows.push({ followerId, followeeId })
    }
  }

  async unfollow(followerId: string, followeeId: string): Promise<void> {
    const i = this.follows.findIndex((e) => e.followerId === followerId && e.followeeId === followeeId)
    if (i >= 0) this.follows.splice(i, 1)
  }

  async block(blockerId: string, blockedId: string): Promise<void> {
    if (!this.blocks.some((e) => e.blockerId === blockerId && e.blockedId === blockedId)) {
      this.blocks.push({ blockerId, blockedId })
    }
    await this.unfollow(blockerId, blockedId)
    await this.unfollow(blockedId, blockerId)
  }

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    const i = this.blocks.findIndex((e) => e.blockerId === blockerId && e.blockedId === blockedId)
    if (i >= 0) this.blocks.splice(i, 1)
  }

  async mute(muterId: string, mutedId: string): Promise<void> {
    if (!this.mutes.some((e) => e.muterId === muterId && e.mutedId === mutedId)) {
      this.mutes.push({ muterId, mutedId })
    }
  }

  async unmute(muterId: string, mutedId: string): Promise<void> {
    const i = this.mutes.findIndex((e) => e.muterId === muterId && e.mutedId === mutedId)
    if (i >= 0) this.mutes.splice(i, 1)
  }

  async isFollowing(followerId: string, followeeId: string): Promise<boolean> {
    return this.follows.some((e) => e.followerId === followerId && e.followeeId === followeeId)
  }

  async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    return this.blocks.some(
      (e) => (e.blockerId === a && e.blockedId === b) || (e.blockerId === b && e.blockedId === a),
    )
  }

  async followersOf(clientId: string): Promise<readonly string[]> {
    return this.follows.filter((e) => e.followeeId === clientId).map((e) => e.followerId)
  }

  async followingOf(clientId: string): Promise<readonly string[]> {
    return this.follows.filter((e) => e.followerId === clientId).map((e) => e.followeeId)
  }

  async blocksInvolving(clientId: string): Promise<readonly BlockEdge[]> {
    return this.blocks
      .filter((e) => e.blockerId === clientId || e.blockedId === clientId)
      .map((e) => ({ blockerId: e.blockerId, blockedId: e.blockedId }))
  }

  async mutesBy(muterId: string): Promise<readonly MuteEdge[]> {
    return this.mutes.filter((e) => e.muterId === muterId).map((e) => ({ muterId: e.muterId, mutedId: e.mutedId }))
  }
}

function profile(overrides: Partial<SocialProfile> & { clientId: string; handle: string }): SocialProfile {
  return {
    id: `id-${overrides.clientId}`,
    displayName: overrides.handle.toUpperCase(),
    bio: null,
    avatarUrl: null,
    interests: [],
    status: "VISIBLE",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  }
}

class InMemoryProfiles {
  readonly byHandle = new Map<string, SocialProfile>()
  readonly byClientId = new Map<string, SocialProfile>()

  seed(p: SocialProfile): void {
    this.byHandle.set(p.handle, p)
    this.byClientId.set(p.clientId, p)
  }

  async findByHandle(handle: string): Promise<SocialProfile | null> {
    return this.byHandle.get(handle) ?? null
  }

  async findByClientId(clientId: string): Promise<SocialProfile | null> {
    return this.byClientId.get(clientId) ?? null
  }
}

describe("createGraphApi", () => {
  it("follow resolves target by handle and returns { created }", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    profiles.seed(profile({ clientId: "c-target", handle: "target", displayName: "Target" }))
    const api = createGraphApi({ repo, profiles })

    await expect(api.follow("c-actor", "target")).resolves.toEqual({ created: true })
    expect(repo.follows).toEqual([{ followerId: "c-actor", followeeId: "c-target" }])

    await expect(api.follow("c-actor", "target")).resolves.toEqual({ created: false })
  })

  it("mutations throw UnknownProfileError when target handle is missing", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    const api = createGraphApi({ repo, profiles })

    await expect(api.follow("c-actor", "ghost")).rejects.toBeInstanceOf(UnknownProfileError)
    await expect(api.unfollow("c-actor", "ghost")).rejects.toBeInstanceOf(UnknownProfileError)
    await expect(api.block("c-actor", "ghost")).rejects.toBeInstanceOf(UnknownProfileError)
    await expect(api.unblock("c-actor", "ghost")).rejects.toBeInstanceOf(UnknownProfileError)
    await expect(api.mute("c-actor", "ghost")).rejects.toBeInstanceOf(UnknownProfileError)
    await expect(api.unmute("c-actor", "ghost")).rejects.toBeInstanceOf(UnknownProfileError)
  })

  it("unfollow/block/unblock/mute/unmute resolve by handle and return {}", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    profiles.seed(profile({ clientId: "c-target", handle: "target" }))
    const api = createGraphApi({ repo, profiles })

    await expect(api.unfollow("c-actor", "target")).resolves.toEqual({})
    await expect(api.block("c-actor", "target")).resolves.toEqual({})
    expect(repo.blocks).toEqual([{ blockerId: "c-actor", blockedId: "c-target" }])

    await expect(api.unblock("c-actor", "target")).resolves.toEqual({})
    expect(repo.blocks).toEqual([])

    await expect(api.mute("c-actor", "target")).resolves.toEqual({})
    expect(repo.mutes).toEqual([{ muterId: "c-actor", mutedId: "c-target" }])

    await expect(api.unmute("c-actor", "target")).resolves.toEqual({})
    expect(repo.mutes).toEqual([])
  })

  it("followers/ following resolve profile then list mapped profiles, dropping nulls", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    const target = profile({ clientId: "c-target", handle: "target", displayName: "Target Name" })
    const a = profile({ clientId: "c-a", handle: "alice", displayName: "Alice" })
    const b = profile({ clientId: "c-b", handle: "bob", displayName: "Bob" })
    profiles.seed(target)
    profiles.seed(a)
    profiles.seed(b)
    // c-ghost follows target but has no profile
    repo.follows.push({ followerId: "c-a", followeeId: "c-target" })
    repo.follows.push({ followerId: "c-ghost", followeeId: "c-target" })
    repo.follows.push({ followerId: "c-b", followeeId: "c-target" })
    repo.follows.push({ followerId: "c-target", followeeId: "c-a" })
    repo.follows.push({ followerId: "c-target", followeeId: "c-ghost" })

    const api = createGraphApi({ repo, profiles })

    await expect(api.followers("target")).resolves.toEqual([
      { handle: "alice", displayName: "Alice" },
      { handle: "bob", displayName: "Bob" },
    ])
    await expect(api.following("target")).resolves.toEqual([
      { handle: "alice", displayName: "Alice" },
    ])
  })

  it("followers/following throw UnknownProfileError for unknown handle", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    const api = createGraphApi({ repo, profiles })

    await expect(api.followers("nobody")).rejects.toBeInstanceOf(UnknownProfileError)
    await expect(api.following("nobody")).rejects.toBeInstanceOf(UnknownProfileError)
  })

  it("first follow creates exactly one notification; second (idempotent) creates none", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    profiles.seed(profile({ clientId: "c-target", handle: "target", displayName: "Target" }))
    const notifications: unknown[] = []
    const api = createGraphApi({
      repo,
      profiles,
      notify: {
        createNotification: async (input) => {
          notifications.push(input)
          return { id: `n-${notifications.length}` }
        },
      },
    })

    await expect(api.follow("c-actor", "target")).resolves.toEqual({ created: true })
    await expect(api.follow("c-actor", "target")).resolves.toEqual({ created: false })

    expect(notifications).toHaveLength(1)
    expect(notifications[0]).toEqual({
      recipientClientId: "c-target",
      actorClientId: "c-actor",
      type: "NEW_FOLLOWER",
      targetType: "PROFILE",
      targetId: "c-target",
    })
  })

  it("no notification when the target blocked the actor (follow throws)", async () => {
    const repo = new InMemoryGraphRepo()
    const profiles = new InMemoryProfiles()
    profiles.seed(profile({ clientId: "c-target", handle: "target", displayName: "Target" }))
    // Target blocked actor
    repo.blocks.push({ blockerId: "c-target", blockedId: "c-actor" })
    const notifications: unknown[] = []
    const api = createGraphApi({
      repo,
      profiles,
      notify: {
        createNotification: async (input) => {
          notifications.push(input)
          return { id: `n-${notifications.length}` }
        },
      },
    })

    const { BlockedRelationshipError } = await import("@/graph")
    await expect(api.follow("c-actor", "target")).rejects.toBeInstanceOf(BlockedRelationshipError)
    expect(notifications).toHaveLength(0)
  })
})
