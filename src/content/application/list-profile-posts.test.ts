import { describe, expect, test, vi } from "vitest"
import { listProfilePosts } from "./list-profile-posts"
import type { ContentRepository, PostRecord } from "../ports/content-repository"

const post = (overrides: Partial<PostRecord> = {}): PostRecord => ({
  id: "post-1",
  authorClientId: "author-1",
  body: "hello",
  mediaUrl: null,
  status: "VISIBLE",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  editedAt: null,
  ...overrides,
})

describe("listProfilePosts", () => {
  test("lists visible posts for the author", async () => {
    const posts = [post(), post({ id: "post-2" })]
    const repo = {
      listFeedPosts: vi.fn().mockResolvedValue(posts),
    } as unknown as ContentRepository

    const result = await listProfilePosts({ repo }, { authorClientId: "author-1" })

    expect(result).toBe(posts)
    expect(repo.listFeedPosts).toHaveBeenCalledWith({
      authorIds: ["author-1"],
      limit: undefined,
    })
  })

  test("forwards the limit", async () => {
    const repo = {
      listFeedPosts: vi.fn().mockResolvedValue([]),
    } as unknown as ContentRepository

    await listProfilePosts({ repo }, { authorClientId: "author-1", limit: 10 })

    expect(repo.listFeedPosts).toHaveBeenCalledWith({
      authorIds: ["author-1"],
      limit: 10,
    })
  })
})
