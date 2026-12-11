import { describe, expect, test, vi } from "vitest"
import { getPost } from "./get-post"
import type { ContentRepository, PostRecord } from "../ports/content-repository"

const basePost = (overrides: Partial<PostRecord> = {}): PostRecord => ({
  id: "post-1",
  authorClientId: "client-1",
  body: "hello world",
  mediaUrl: null,
  status: "VISIBLE",
  createdAt: new Date("2026-01-01T01:00:00.000Z"),
  editedAt: null,
  ...overrides,
})

describe("getPost", () => {
  test("returns a visible post", async () => {
    const post = basePost({ status: "VISIBLE" })
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn().mockResolvedValue(post),
      countPostsSince: vi.fn(),
    } as unknown as ContentRepository

    const result = await getPost({ repo }, "post-1")

    expect(result).toBe(post)
    expect(repo.findPostById).toHaveBeenCalledWith("post-1")
  })

  test("returns null when the post is hidden", async () => {
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn().mockResolvedValue(basePost({ status: "HIDDEN" })),
      countPostsSince: vi.fn(),
    } as unknown as ContentRepository

    await expect(getPost({ repo }, "post-1")).resolves.toBeNull()
  })

  test("returns null when the post is removed", async () => {
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn().mockResolvedValue(basePost({ status: "REMOVED" })),
      countPostsSince: vi.fn(),
    } as unknown as ContentRepository

    await expect(getPost({ repo }, "post-1")).resolves.toBeNull()
  })

  test("returns null when the post is missing", async () => {
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn().mockResolvedValue(null),
      countPostsSince: vi.fn(),
    } as unknown as ContentRepository

    await expect(getPost({ repo }, "missing")).resolves.toBeNull()
  })
})
