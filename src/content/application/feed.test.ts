import { describe, expect, test, vi } from "vitest"
import { listFeed } from "./feed"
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

function makeRepo(posts: PostRecord[] = [post()]) {
  return {
    listFeedPosts: vi.fn().mockResolvedValue(posts),
  } as unknown as ContentRepository
}

describe("listFeed", () => {
  test("following scope uses follow set, excludes hidden authors, and forwards limit", async () => {
    const posts = [post()]
    const repo = makeRepo(posts)
    const graph = {
      followingOf: vi.fn().mockResolvedValue(["author-1", "author-2"]),
      hiddenAuthorIds: vi.fn().mockResolvedValue(new Set(["author-2", "blocked-1"])),
    }

    const result = await listFeed({ repo, graph }, { viewerClientId: "viewer-1", scope: "following", limit: 25 })

    expect(result).toBe(posts)
    expect(graph.followingOf).toHaveBeenCalledWith("viewer-1")
    expect(graph.hiddenAuthorIds).toHaveBeenCalledWith("viewer-1")
    expect(repo.listFeedPosts).toHaveBeenCalledWith({
      authorIds: ["author-1", "author-2"],
      excludeAuthorIds: ["author-2", "blocked-1"],
      limit: 25,
    })
  })

  test("following scope returns [] and does not query posts when following is empty", async () => {
    const repo = makeRepo()
    const graph = {
      followingOf: vi.fn().mockResolvedValue([]),
      hiddenAuthorIds: vi.fn().mockResolvedValue(new Set(["blocked-1"])),
    }

    const result = await listFeed({ repo, graph }, { viewerClientId: "viewer-1", scope: "following" })

    expect(result).toEqual([])
    expect(graph.followingOf).toHaveBeenCalledWith("viewer-1")
    expect(graph.hiddenAuthorIds).not.toHaveBeenCalled()
    expect(repo.listFeedPosts).not.toHaveBeenCalled()
  })

  test("all scope passes no author filter but excludes hidden authors", async () => {
    const repo = makeRepo([])
    const graph = {
      followingOf: vi.fn().mockResolvedValue(["author-1"]),
      hiddenAuthorIds: vi.fn().mockResolvedValue(new Set(["muted-1"])),
    }

    const result = await listFeed({ repo, graph }, { viewerClientId: "viewer-1", scope: "all" })

    expect(result).toEqual([])
    expect(graph.followingOf).not.toHaveBeenCalled()
    expect(graph.hiddenAuthorIds).toHaveBeenCalledWith("viewer-1")
    expect(repo.listFeedPosts).toHaveBeenCalledWith({
      authorIds: undefined,
      excludeAuthorIds: ["muted-1"],
      limit: undefined,
    })
  })

  test("all scope forwards limit and empty exclude list when no hidden authors", async () => {
    const repo = makeRepo([])
    const graph = {
      followingOf: vi.fn(),
      hiddenAuthorIds: vi.fn().mockResolvedValue(new Set()),
    }

    await listFeed({ repo, graph }, { viewerClientId: "viewer-1", scope: "all", limit: 5 })

    expect(repo.listFeedPosts).toHaveBeenCalledWith({
      authorIds: undefined,
      excludeAuthorIds: [],
      limit: 5,
    })
  })
})
