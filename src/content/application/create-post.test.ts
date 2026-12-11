import { describe, expect, test, vi } from "vitest"
import { POST_RATE_LIMIT, POST_RATE_WINDOW_MS, RateLimitError, createPost } from "./create-post"
import { ContentValidationError } from "../domain/content"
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

describe("createPost", () => {
  test("validates and trims body before creating", async () => {
    const created = basePost({ body: "hello world" })
    const repo = {
      createPost: vi.fn().mockResolvedValue(created),
      findPostById: vi.fn(),
      countPostsSince: vi.fn().mockResolvedValue(0),
    } as unknown as ContentRepository

    const result = await createPost({ repo }, { authorClientId: "client-1", body: "  hello world  " })

    expect(result).toBe(created)
    expect(repo.createPost).toHaveBeenCalledWith({
      authorClientId: "client-1",
      body: "hello world",
      mediaUrl: undefined,
    })
  })

  test("rejects an empty body", async () => {
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn(),
      countPostsSince: vi.fn().mockResolvedValue(0),
    } as unknown as ContentRepository

    await expect(createPost({ repo }, { authorClientId: "client-1", body: "   " })).rejects.toBeInstanceOf(
      ContentValidationError,
    )
    expect(repo.countPostsSince).not.toHaveBeenCalled()
    expect(repo.createPost).not.toHaveBeenCalled()
  })

  test("rejects a body over the max length", async () => {
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn(),
      countPostsSince: vi.fn().mockResolvedValue(0),
    } as unknown as ContentRepository

    await expect(createPost({ repo }, { authorClientId: "client-1", body: "a".repeat(2001) })).rejects.toBeInstanceOf(
      ContentValidationError,
    )
    expect(repo.countPostsSince).not.toHaveBeenCalled()
    expect(repo.createPost).not.toHaveBeenCalled()
  })

  test("creates a post when under the rate limit", async () => {
    const created = basePost()
    const repo = {
      createPost: vi.fn().mockResolvedValue(created),
      findPostById: vi.fn(),
      countPostsSince: vi.fn().mockResolvedValue(POST_RATE_LIMIT - 1),
    } as unknown as ContentRepository
    const now = () => new Date("2026-01-01T02:00:00.000Z")

    const result = await createPost({ repo, now }, { authorClientId: "client-1", body: "hello world", mediaUrl: "https://x.test/p.png" })

    expect(result).toBe(created)
    expect(repo.countPostsSince).toHaveBeenCalledWith(
      "client-1",
      new Date("2026-01-01T01:00:00.000Z"),
    )
    expect(repo.createPost).toHaveBeenCalledWith({
      authorClientId: "client-1",
      body: "hello world",
      mediaUrl: "https://x.test/p.png",
    })
  })

  test("throws RateLimitError when at the rate limit", async () => {
    const repo = {
      createPost: vi.fn(),
      findPostById: vi.fn(),
      countPostsSince: vi.fn().mockResolvedValue(POST_RATE_LIMIT),
    } as unknown as ContentRepository
    const now = () => new Date("2026-01-01T02:00:00.000Z")

    await expect(createPost({ repo, now }, { authorClientId: "client-1", body: "hello world" })).rejects.toBeInstanceOf(
      RateLimitError,
    )
    expect(repo.createPost).not.toHaveBeenCalled()
  })

  test("uses the injected clock for the rate window boundary", async () => {
    const repo = {
      createPost: vi.fn().mockResolvedValue(basePost()),
      findPostById: vi.fn(),
      countPostsSince: vi.fn().mockResolvedValue(0),
    } as unknown as ContentRepository
    const now = () => new Date("2026-06-15T12:30:00.000Z")

    await createPost({ repo, now }, { authorClientId: "client-1", body: "hello" })

    const expectedSince = new Date(now().getTime() - POST_RATE_WINDOW_MS)
    expect(repo.countPostsSince).toHaveBeenCalledWith("client-1", expectedSince)
  })

  test("exports the configured rate limit constants", () => {
    expect(POST_RATE_LIMIT).toBe(10)
    expect(POST_RATE_WINDOW_MS).toBe(60 * 60 * 1000)
  })
})
