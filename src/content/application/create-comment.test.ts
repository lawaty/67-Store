import { describe, expect, test, vi } from "vitest"
import {
  COMMENT_RATE_LIMIT,
  COMMENT_RATE_WINDOW_MS,
  PostNotFoundError,
  createComment,
} from "./create-comment"
import { ContentStatusError, ContentValidationError } from "../domain/content"
import { RateLimitError } from "./create-post"
import type { CommentRecord, ContentRepository, PostRecord } from "../ports/content-repository"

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

const baseComment = (overrides: Partial<CommentRecord> = {}): CommentRecord => ({
  id: "comment-1",
  postId: "post-1",
  authorClientId: "client-2",
  body: "nice post",
  status: "VISIBLE",
  createdAt: new Date("2026-01-01T01:00:00.000Z"),
  ...overrides,
})

describe("createComment", () => {
  test("validation: rejects empty body", async () => {
    const repo = {
      findPostById: vi.fn(),
      countCommentsSince: vi.fn(),
      createComment: vi.fn(),
    } as unknown as ContentRepository

    await expect(
      createComment({ repo }, { postId: "post-1", authorClientId: "client-2", body: "   " }),
    ).rejects.toBeInstanceOf(ContentValidationError)
    expect(repo.findPostById).not.toHaveBeenCalled()
    expect(repo.countCommentsSince).not.toHaveBeenCalled()
    expect(repo.createComment).not.toHaveBeenCalled()
  })

  test("validation: rejects body over max length", async () => {
    const repo = {
      findPostById: vi.fn(),
      countCommentsSince: vi.fn(),
      createComment: vi.fn(),
    } as unknown as ContentRepository

    await expect(
      createComment({ repo }, { postId: "post-1", authorClientId: "client-2", body: "a".repeat(1001) }),
    ).rejects.toBeInstanceOf(ContentValidationError)
    expect(repo.findPostById).not.toHaveBeenCalled()
    expect(repo.createComment).not.toHaveBeenCalled()
  })

  test("missing post throws PostNotFoundError", async () => {
    const repo = {
      findPostById: vi.fn().mockResolvedValue(null),
      countCommentsSince: vi.fn(),
      createComment: vi.fn(),
    } as unknown as ContentRepository

    await expect(
      createComment({ repo }, { postId: "missing", authorClientId: "client-2", body: "hi" }),
    ).rejects.toBeInstanceOf(PostNotFoundError)
    expect(repo.findPostById).toHaveBeenCalledWith("missing")
    expect(repo.countCommentsSince).not.toHaveBeenCalled()
    expect(repo.createComment).not.toHaveBeenCalled()
  })

  test("hidden/removed post rejected", async () => {
    const repo = {
      findPostById: vi
        .fn()
        .mockResolvedValueOnce(basePost({ status: "HIDDEN" }))
        .mockResolvedValueOnce(basePost({ status: "REMOVED" })),
      countCommentsSince: vi.fn(),
      createComment: vi.fn(),
    } as unknown as ContentRepository

    await expect(
      createComment({ repo }, { postId: "post-1", authorClientId: "client-2", body: "hi" }),
    ).rejects.toBeInstanceOf(ContentStatusError)
    await expect(
      createComment({ repo }, { postId: "post-1", authorClientId: "client-2", body: "hi" }),
    ).rejects.toBeInstanceOf(ContentStatusError)
    expect(repo.countCommentsSince).not.toHaveBeenCalled()
    expect(repo.createComment).not.toHaveBeenCalled()
  })

  test("rate limit at limit throws RateLimitError", async () => {
    const repo = {
      findPostById: vi.fn().mockResolvedValue(basePost({ status: "VISIBLE" })),
      countCommentsSince: vi.fn().mockResolvedValue(COMMENT_RATE_LIMIT),
      createComment: vi.fn(),
    } as unknown as ContentRepository
    const now = () => new Date("2026-01-01T02:00:00.000Z")

    await expect(
      createComment({ repo, now }, { postId: "post-1", authorClientId: "client-2", body: "hi" }),
    ).rejects.toBeInstanceOf(RateLimitError)
    expect(repo.createComment).not.toHaveBeenCalled()
  })

  test("rate limit over limit throws RateLimitError", async () => {
    const repo = {
      findPostById: vi.fn().mockResolvedValue(basePost({ status: "VISIBLE" })),
      countCommentsSince: vi.fn().mockResolvedValue(COMMENT_RATE_LIMIT + 1),
      createComment: vi.fn(),
    } as unknown as ContentRepository
    const now = () => new Date("2026-01-01T02:00:00.000Z")

    await expect(
      createComment({ repo, now }, { postId: "post-1", authorClientId: "client-2", body: "hi" }),
    ).rejects.toBeInstanceOf(RateLimitError)
    expect(repo.createComment).not.toHaveBeenCalled()
  })

  test("under limit creates comment", async () => {
    const created = baseComment()
    const repo = {
      findPostById: vi.fn().mockResolvedValue(basePost({ status: "VISIBLE" })),
      countCommentsSince: vi.fn().mockResolvedValue(COMMENT_RATE_LIMIT - 1),
      createComment: vi.fn().mockResolvedValue(created),
    } as unknown as ContentRepository
    const now = () => new Date("2026-01-01T02:00:00.000Z")

    const result = await createComment(
      { repo, now },
      { postId: "post-1", authorClientId: "client-2", body: "  nice post  " },
    )

    expect(result).toBe(created)
    expect(repo.countCommentsSince).toHaveBeenCalledWith(
      "client-2",
      new Date("2026-01-01T01:00:00.000Z"),
    )
    expect(repo.createComment).toHaveBeenCalledWith({
      postId: "post-1",
      authorClientId: "client-2",
      body: "nice post",
    })
  })

  test("uses injected clock for rate window boundary", async () => {
    const repo = {
      findPostById: vi.fn().mockResolvedValue(basePost({ status: "VISIBLE" })),
      countCommentsSince: vi.fn().mockResolvedValue(0),
      createComment: vi.fn().mockResolvedValue(baseComment()),
    } as unknown as ContentRepository
    const now = () => new Date("2026-06-15T12:30:00.000Z")

    await createComment({ repo, now }, { postId: "post-1", authorClientId: "client-2", body: "hi" })

    const expectedSince = new Date(now().getTime() - COMMENT_RATE_WINDOW_MS)
    expect(repo.countCommentsSince).toHaveBeenCalledWith("client-2", expectedSince)
  })

  test("exports configured rate limit constants", () => {
    expect(COMMENT_RATE_LIMIT).toBe(60)
    expect(COMMENT_RATE_WINDOW_MS).toBe(60 * 60 * 1000)
  })
})
