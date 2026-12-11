import { describe, expect, test, vi } from "vitest"
import { addReaction, countReactions, removeReaction } from "./react"
import { ContentValidationError } from "../domain/content"
import type { ContentRepository, ReactionRecord } from "../ports/content-repository"

const baseReaction = (overrides: Partial<ReactionRecord> = {}): ReactionRecord => ({
  id: "reaction-1",
  clientId: "client-1",
  postId: "post-1",
  commentId: null,
  kind: "like",
  createdAt: new Date("2026-01-01T01:00:00.000Z"),
  ...overrides,
})

describe("addReaction", () => {
  test("throws when target is invalid (both postId and commentId)", async () => {
    const repo = { addReaction: vi.fn() } as unknown as ContentRepository

    await expect(
      addReaction({ repo }, { clientId: "client-1", postId: "post-1", commentId: "comment-1" }),
    ).rejects.toBeInstanceOf(ContentValidationError)
    expect(repo.addReaction).not.toHaveBeenCalled()
  })

  test("throws when target is invalid (neither postId nor commentId)", async () => {
    const repo = { addReaction: vi.fn() } as unknown as ContentRepository

    await expect(addReaction({ repo }, { clientId: "client-1" })).rejects.toBeInstanceOf(
      ContentValidationError,
    )
    expect(repo.addReaction).not.toHaveBeenCalled()
  })

  test("defaults kind to like and passes through to repo (post target)", async () => {
    const created = baseReaction()
    const repo = { addReaction: vi.fn().mockResolvedValue(created) } as unknown as ContentRepository

    const result = await addReaction({ repo }, { clientId: "client-1", postId: "post-1" })

    expect(result).toBe(created)
    expect(repo.addReaction).toHaveBeenCalledWith({
      clientId: "client-1",
      postId: "post-1",
      commentId: undefined,
      kind: "like",
    })
  })

  test("passes through to repo for comment target with explicit kind", async () => {
    const created = baseReaction({
      id: "reaction-2",
      postId: null,
      commentId: "comment-1",
      kind: "love",
    })
    const repo = { addReaction: vi.fn().mockResolvedValue(created) } as unknown as ContentRepository

    const result = await addReaction(
      { repo },
      { clientId: "client-1", commentId: "comment-1", kind: "love" },
    )

    expect(result).toBe(created)
    expect(repo.addReaction).toHaveBeenCalledWith({
      clientId: "client-1",
      postId: undefined,
      commentId: "comment-1",
      kind: "love",
    })
  })
})

describe("removeReaction", () => {
  test("throws when target is invalid (both/neither)", async () => {
    const repo = { removeReaction: vi.fn() } as unknown as ContentRepository

    await expect(
      removeReaction({ repo }, { clientId: "client-1", postId: "post-1", commentId: "comment-1" }),
    ).rejects.toBeInstanceOf(ContentValidationError)
    await expect(removeReaction({ repo }, { clientId: "client-1" })).rejects.toBeInstanceOf(
      ContentValidationError,
    )
    expect(repo.removeReaction).not.toHaveBeenCalled()
  })

  test("passes through to repo for post target", async () => {
    const repo = { removeReaction: vi.fn().mockResolvedValue(undefined) } as unknown as ContentRepository

    await removeReaction({ repo }, { clientId: "client-1", postId: "post-1", kind: "like" })

    expect(repo.removeReaction).toHaveBeenCalledWith({
      clientId: "client-1",
      postId: "post-1",
      commentId: undefined,
      kind: "like",
    })
  })

  test("passes through to repo for comment target", async () => {
    const repo = { removeReaction: vi.fn().mockResolvedValue(undefined) } as unknown as ContentRepository

    await removeReaction({ repo }, { clientId: "client-1", commentId: "comment-1" })

    expect(repo.removeReaction).toHaveBeenCalledWith({
      clientId: "client-1",
      postId: undefined,
      commentId: "comment-1",
      kind: undefined,
    })
  })
})

describe("countReactions", () => {
  test("passes through to repo for post target", async () => {
    const repo = { countReactions: vi.fn().mockResolvedValue(3) } as unknown as ContentRepository

    const result = await countReactions({ repo }, { postId: "post-1", kind: "like" })

    expect(result).toBe(3)
    expect(repo.countReactions).toHaveBeenCalledWith({
      postId: "post-1",
      commentId: undefined,
      kind: "like",
    })
  })

  test("passes through to repo for comment target", async () => {
    const repo = { countReactions: vi.fn().mockResolvedValue(7) } as unknown as ContentRepository

    const result = await countReactions({ repo }, { commentId: "comment-1" })

    expect(result).toBe(7)
    expect(repo.countReactions).toHaveBeenCalledWith({
      postId: undefined,
      commentId: "comment-1",
      kind: undefined,
    })
  })
})
