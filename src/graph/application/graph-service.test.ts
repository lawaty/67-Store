import { describe, expect, test } from "vitest"

import {
  BlockedRelationshipError,
  blockedBetween,
  block,
  follow,
  hiddenAuthorIds,
  listFollowers,
  listFollowing,
  mute,
  unblock,
  unfollow,
  unmute,
  visibleAuthorIds,
} from "./graph-service"
import { SelfEdgeError, type BlockEdge, type MuteEdge } from "@/graph/domain/graph"
import type { GraphRepository } from "@/graph/ports/graph-repository"

class InMemoryGraphRepository implements GraphRepository {
  readonly follows = new Set<string>()
  readonly blocks: BlockEdge[] = []
  readonly mutes: MuteEdge[] = []

  private followKey(followerId: string, followeeId: string): string {
    return `${followerId}->${followeeId}`
  }

  async follow(followerId: string, followeeId: string): Promise<void> {
    this.follows.add(this.followKey(followerId, followeeId))
  }

  async unfollow(followerId: string, followeeId: string): Promise<void> {
    this.follows.delete(this.followKey(followerId, followeeId))
  }

  async block(blockerId: string, blockedId: string): Promise<void> {
    if (!this.blocks.some((b) => b.blockerId === blockerId && b.blockedId === blockedId)) {
      this.blocks.push({ blockerId, blockedId })
    }
    // block removes follows both ways
    this.follows.delete(this.followKey(blockerId, blockedId))
    this.follows.delete(this.followKey(blockedId, blockerId))
  }

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    const index = this.blocks.findIndex((b) => b.blockerId === blockerId && b.blockedId === blockedId)
    if (index >= 0) this.blocks.splice(index, 1)
  }

  async mute(muterId: string, mutedId: string): Promise<void> {
    if (!this.mutes.some((m) => m.muterId === muterId && m.mutedId === mutedId)) {
      this.mutes.push({ muterId, mutedId })
    }
  }

  async unmute(muterId: string, mutedId: string): Promise<void> {
    const index = this.mutes.findIndex((m) => m.muterId === muterId && m.mutedId === mutedId)
    if (index >= 0) this.mutes.splice(index, 1)
  }

  async isFollowing(followerId: string, followeeId: string): Promise<boolean> {
    return this.follows.has(this.followKey(followerId, followeeId))
  }

  async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    return this.blocks.some(
      (block) =>
        (block.blockerId === a && block.blockedId === b) ||
        (block.blockerId === b && block.blockedId === a),
    )
  }

  async followersOf(clientId: string): Promise<readonly string[]> {
    const followers: string[] = []
    for (const key of this.follows) {
      const [followerId, followeeId] = key.split("->")
      if (followeeId === clientId) followers.push(followerId)
    }
    return followers
  }

  async followingOf(clientId: string): Promise<readonly string[]> {
    const following: string[] = []
    for (const key of this.follows) {
      const [followerId, followeeId] = key.split("->")
      if (followerId === clientId) following.push(followeeId)
    }
    return following
  }

  async blocksInvolving(clientId: string): Promise<readonly BlockEdge[]> {
    return this.blocks.filter((b) => b.blockerId === clientId || b.blockedId === clientId)
  }

  async mutesBy(muterId: string): Promise<readonly MuteEdge[]> {
    return this.mutes.filter((m) => m.muterId === muterId)
  }
}

describe("graph service", () => {
  test("BlockedRelationshipError has the correct name", () => {
    const error = new BlockedRelationshipError()
    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe("BlockedRelationshipError")
  })

  test("follow creates a relationship and is idempotent on the second call", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }

    const first = await follow(deps, { actorId: "a", targetId: "b" })
    const second = await follow(deps, { actorId: "a", targetId: "b" })

    expect(first).toEqual({ created: true })
    expect(second).toEqual({ created: false })
    expect(await repo.isFollowing("a", "b")).toBe(true)
  })

  test("blocked follow is rejected", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await block(deps, { actorId: "b", targetId: "a" })

    await expect(follow(deps, { actorId: "a", targetId: "b" })).rejects.toBeInstanceOf(
      BlockedRelationshipError,
    )
    expect(await repo.isFollowing("a", "b")).toBe(false)
  })

  test("self-edge is rejected", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }

    await expect(follow(deps, { actorId: "a", targetId: "a" })).rejects.toBeInstanceOf(SelfEdgeError)
    await expect(unfollow(deps, { actorId: "a", targetId: "a" })).rejects.toBeInstanceOf(SelfEdgeError)
    await expect(block(deps, { actorId: "a", targetId: "a" })).rejects.toBeInstanceOf(SelfEdgeError)
    await expect(unblock(deps, { actorId: "a", targetId: "a" })).rejects.toBeInstanceOf(SelfEdgeError)
    await expect(mute(deps, { actorId: "a", targetId: "a" })).rejects.toBeInstanceOf(SelfEdgeError)
    await expect(unmute(deps, { actorId: "a", targetId: "a" })).rejects.toBeInstanceOf(SelfEdgeError)
  })

  test("unfollow removes the relationship", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await follow(deps, { actorId: "a", targetId: "b" })

    await unfollow(deps, { actorId: "a", targetId: "b" })

    expect(await repo.isFollowing("a", "b")).toBe(false)
  })

  test("block/unblock/mute/unmute pass through to the repo", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }

    await block(deps, { actorId: "a", targetId: "b" })
    expect(await repo.isBlockedEitherWay("a", "b")).toBe(true)

    await unblock(deps, { actorId: "a", targetId: "b" })
    expect(await repo.isBlockedEitherWay("a", "b")).toBe(false)

    await mute(deps, { actorId: "a", targetId: "b" })
    expect(repo.mutes).toContainEqual({ muterId: "a", mutedId: "b" })

    await unmute(deps, { actorId: "a", targetId: "b" })
    expect(repo.mutes).toHaveLength(0)
  })

  test("block removes follows both ways (repo behavior) and is delegated", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await follow(deps, { actorId: "a", targetId: "b" })
    await follow(deps, { actorId: "b", targetId: "a" })

    await block(deps, { actorId: "a", targetId: "b" })

    expect(await repo.isFollowing("a", "b")).toBe(false)
    expect(await repo.isFollowing("b", "a")).toBe(false)
  })

  test("listFollowers and listFollowing pass through", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await follow(deps, { actorId: "a", targetId: "c" })
    await follow(deps, { actorId: "b", targetId: "c" })
    await follow(deps, { actorId: "c", targetId: "d" })

    await expect(listFollowers(deps, "c")).resolves.toEqual(["a", "b"])
    await expect(listFollowing(deps, "c")).resolves.toEqual(["d"])
  })

  test("blockedBetween delegates to repo.isBlockedEitherWay", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await block(deps, { actorId: "a", targetId: "b" })

    await expect(blockedBetween(deps, "a", "b")).resolves.toBe(true)
    await expect(blockedBetween(deps, "b", "a")).resolves.toBe(true)
    await expect(blockedBetween(deps, "a", "c")).resolves.toBe(false)
  })

  test("hiddenAuthorIds includes blocked-either-way + viewer mutes", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await block(deps, { actorId: "viewer", targetId: "blocked-by-viewer" })
    await block(deps, { actorId: "blocked-viewer", targetId: "viewer" })
    await mute(deps, { actorId: "viewer", targetId: "muted-by-viewer" })
    await mute(deps, { actorId: "someone-else", targetId: "viewer" }) // reverse mute: should not hide

    const hidden = await hiddenAuthorIds(deps, "viewer")

    expect(hidden.has("blocked-by-viewer")).toBe(true)
    expect(hidden.has("blocked-viewer")).toBe(true)
    expect(hidden.has("muted-by-viewer")).toBe(true)
    expect(hidden.has("someone-else")).toBe(false)
    expect(hidden.has("viewer")).toBe(false)
  })

  test("visibleAuthorIds filters candidates using blocked/muted edges", async () => {
    const repo = new InMemoryGraphRepository()
    const deps = { repo }
    await block(deps, { actorId: "viewer", targetId: "b1" })
    await block(deps, { actorId: "b2", targetId: "viewer" })
    await mute(deps, { actorId: "viewer", targetId: "m1" })

    const visible = await visibleAuthorIds(deps, "viewer", ["ok", "b1", "ok2", "b2", "m1", "ok3", "ok"])

    expect(visible).toEqual(["ok", "ok2", "ok3"])
  })
})
