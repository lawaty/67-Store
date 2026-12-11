import { describe, expect, it, vi } from "vitest"
import type { PrismaClient } from "@prisma/client"
import { createPrismaContentRepository } from "./content-repository"

function makeDb() {
  return {
    post: {
      create: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    comment: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
    },
    reaction: {
      upsert: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
    },
  } as unknown as PrismaClient
}

const row = {
  id: "post-1",
  authorClientId: "client-1",
  body: "Hello world",
  mediaUrl: "https://example.com/p.png",
  status: "VISIBLE" as const,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  editedAt: new Date("2026-01-02T00:00:00.000Z"),
}

const mapped = {
  id: "post-1",
  authorClientId: "client-1",
  body: "Hello world",
  mediaUrl: "https://example.com/p.png",
  status: "VISIBLE" as const,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  editedAt: new Date("2026-01-02T00:00:00.000Z"),
}

const commentRow = {
  id: "comment-1",
  postId: "post-1",
  authorClientId: "client-2",
  body: "Nice post",
  status: "VISIBLE" as const,
  createdAt: new Date("2026-01-03T00:00:00.000Z"),
}

const commentMapped = {
  id: "comment-1",
  postId: "post-1",
  authorClientId: "client-2",
  body: "Nice post",
  status: "VISIBLE" as const,
  createdAt: new Date("2026-01-03T00:00:00.000Z"),
}

const postReactionRow = {
  id: "reaction-1",
  clientId: "client-2",
  postId: "post-1",
  commentId: null,
  kind: "like",
  createdAt: new Date("2026-01-04T00:00:00.000Z"),
}

const commentReactionRow = {
  id: "reaction-2",
  clientId: "client-2",
  postId: null,
  commentId: "comment-1",
  kind: "like",
  createdAt: new Date("2026-01-05T00:00:00.000Z"),
}

describe("createPrismaContentRepository.createPost", () => {
  it("passes the right data and returns the mapped row", async () => {
    const db = makeDb()
    ;(db.post.create as ReturnType<typeof vi.fn>).mockResolvedValue(row)
    const repo = createPrismaContentRepository(db)

    const result = await repo.createPost({
      authorClientId: "client-1",
      body: "Hello world",
      mediaUrl: "https://example.com/p.png",
    })

    expect(db.post.create).toHaveBeenCalledWith({
      data: {
        authorClientId: "client-1",
        body: "Hello world",
        mediaUrl: "https://example.com/p.png",
      },
    })
    expect(result).toEqual(mapped)
  })

  it("defaults mediaUrl to null when omitted", async () => {
    const db = makeDb()
    ;(db.post.create as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...row,
      mediaUrl: null,
    })
    const repo = createPrismaContentRepository(db)

    const result = await repo.createPost({
      authorClientId: "client-1",
      body: "Hello world",
    })

    expect(db.post.create).toHaveBeenCalledWith({
      data: {
        authorClientId: "client-1",
        body: "Hello world",
        mediaUrl: null,
      },
    })
    expect(result.mediaUrl).toBeNull()
  })
})

describe("createPrismaContentRepository.findPostById", () => {
  it("returns a mapped post and null when absent", async () => {
    const db = makeDb()
    ;(db.post.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null)
    const repo = createPrismaContentRepository(db)

    await expect(repo.findPostById("post-1")).resolves.toEqual(mapped)
    await expect(repo.findPostById("missing")).resolves.toBeNull()

    expect(db.post.findUnique).toHaveBeenNthCalledWith(1, { where: { id: "post-1" } })
    expect(db.post.findUnique).toHaveBeenNthCalledWith(2, { where: { id: "missing" } })
  })
})

describe("createPrismaContentRepository.countPostsSince", () => {
  it("counts posts for the author since the given date", async () => {
    const db = makeDb()
    ;(db.post.count as ReturnType<typeof vi.fn>).mockResolvedValue(3)
    const repo = createPrismaContentRepository(db)
    const since = new Date("2026-01-01T00:00:00.000Z")

    await expect(repo.countPostsSince("client-1", since)).resolves.toBe(3)

    expect(db.post.count).toHaveBeenCalledWith({
      where: {
        authorClientId: "client-1",
        createdAt: { gte: since },
      },
    })
  })
})

describe("createPrismaContentRepository.countCommentsSince", () => {
  it("counts comments for the author since the given date", async () => {
    const db = makeDb()
    ;(db.comment.count as ReturnType<typeof vi.fn>).mockResolvedValue(2)
    const repo = createPrismaContentRepository(db)
    const since = new Date("2026-01-01T00:00:00.000Z")

    await expect(repo.countCommentsSince("client-2", since)).resolves.toBe(2)

    expect(db.comment.count).toHaveBeenCalledWith({
      where: {
        authorClientId: "client-2",
        createdAt: { gte: since },
      },
    })
  })
})

describe("createPrismaContentRepository.createComment", () => {
  it("passes the right data and returns the mapped row", async () => {
    const db = makeDb()
    ;(db.comment.create as ReturnType<typeof vi.fn>).mockResolvedValue(commentRow)
    const repo = createPrismaContentRepository(db)

    const result = await repo.createComment({
      postId: "post-1",
      authorClientId: "client-2",
      body: "Nice post",
    })

    expect(db.comment.create).toHaveBeenCalledWith({
      data: {
        postId: "post-1",
        authorClientId: "client-2",
        body: "Nice post",
      },
    })
    expect(result).toEqual(commentMapped)
  })
})

describe("createPrismaContentRepository.findCommentById", () => {
  it("returns a mapped comment and null when absent", async () => {
    const db = makeDb()
    ;(db.comment.findUnique as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(commentRow)
      .mockResolvedValueOnce(null)
    const repo = createPrismaContentRepository(db)

    await expect(repo.findCommentById("comment-1")).resolves.toEqual(commentMapped)
    await expect(repo.findCommentById("missing")).resolves.toBeNull()

    expect(db.comment.findUnique).toHaveBeenNthCalledWith(1, { where: { id: "comment-1" } })
    expect(db.comment.findUnique).toHaveBeenNthCalledWith(2, { where: { id: "missing" } })
  })
})

describe("createPrismaContentRepository.listComments", () => {
  it("lists comments for a post oldest first and maps rows", async () => {
    const db = makeDb()
    const later = { ...commentRow, id: "comment-2", createdAt: new Date("2026-01-04T00:00:00.000Z") }
    ;(db.comment.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([commentRow, later])
    const repo = createPrismaContentRepository(db)

    const result = await repo.listComments("post-1")

    expect(db.comment.findMany).toHaveBeenCalledWith({
      where: { postId: "post-1" },
      orderBy: { createdAt: "asc" },
    })
    expect(result).toEqual([
      commentMapped,
      { ...commentMapped, id: "comment-2", createdAt: new Date("2026-01-04T00:00:00.000Z") },
    ])
  })
})

describe("createPrismaContentRepository.addReaction", () => {
  it("upserts a post reaction with the matching unique target and defaults kind to like", async () => {
    const db = makeDb()
    ;(db.reaction.upsert as ReturnType<typeof vi.fn>).mockResolvedValue(postReactionRow)
    const repo = createPrismaContentRepository(db)

    const result = await repo.addReaction({ clientId: "client-2", postId: "post-1" })

    expect(db.reaction.upsert).toHaveBeenCalledWith({
      where: {
        clientId_postId_kind: {
          clientId: "client-2",
          postId: "post-1",
          kind: "like",
        },
      },
      create: { clientId: "client-2", postId: "post-1", commentId: null, kind: "like" },
      update: {},
    })
    expect(result).toEqual(postReactionRow)
  })

  it("upserts a comment reaction with the matching unique target", async () => {
    const db = makeDb()
    ;(db.reaction.upsert as ReturnType<typeof vi.fn>).mockResolvedValue(commentReactionRow)
    const repo = createPrismaContentRepository(db)

    const result = await repo.addReaction({ clientId: "client-2", commentId: "comment-1", kind: "like" })

    expect(db.reaction.upsert).toHaveBeenCalledWith({
      where: {
        clientId_commentId_kind: {
          clientId: "client-2",
          commentId: "comment-1",
          kind: "like",
        },
      },
      create: { clientId: "client-2", postId: null, commentId: "comment-1", kind: "like" },
      update: {},
    })
    expect(result).toEqual(commentReactionRow)
  })
})

describe("createPrismaContentRepository.removeReaction", () => {
  it("deletes a post reaction by target and kind", async () => {
    const db = makeDb()
    ;(db.reaction.deleteMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 1 })
    const repo = createPrismaContentRepository(db)

    await repo.removeReaction({ clientId: "client-2", postId: "post-1", kind: "like" })

    expect(db.reaction.deleteMany).toHaveBeenCalledWith({
      where: { clientId: "client-2", postId: "post-1", kind: "like" },
    })
  })

  it("deletes a comment reaction by target and kind (default like)", async () => {
    const db = makeDb()
    ;(db.reaction.deleteMany as ReturnType<typeof vi.fn>).mockResolvedValue({ count: 0 })
    const repo = createPrismaContentRepository(db)

    await repo.removeReaction({ clientId: "client-2", commentId: "comment-1" })

    expect(db.reaction.deleteMany).toHaveBeenCalledWith({
      where: { clientId: "client-2", commentId: "comment-1", kind: "like" },
    })
  })
})

describe("createPrismaContentRepository.countReactions", () => {
  it("counts post reactions with the target/kind filter", async () => {
    const db = makeDb()
    ;(db.reaction.count as ReturnType<typeof vi.fn>).mockResolvedValue(5)
    const repo = createPrismaContentRepository(db)

    await expect(repo.countReactions({ postId: "post-1", kind: "like" })).resolves.toBe(5)

    expect(db.reaction.count).toHaveBeenCalledWith({
      where: { postId: "post-1", kind: "like" },
    })
  })

  it("counts comment reactions and defaults kind to like", async () => {
    const db = makeDb()
    ;(db.reaction.count as ReturnType<typeof vi.fn>).mockResolvedValue(2)
    const repo = createPrismaContentRepository(db)

    await expect(repo.countReactions({ commentId: "comment-1" })).resolves.toBe(2)

    expect(db.reaction.count).toHaveBeenCalledWith({
      where: { commentId: "comment-1", kind: "like" },
    })
  })
})

describe("createPrismaContentRepository.setPostStatus", () => {
  it("updates the post status by id", async () => {
    const db = makeDb()
    ;(db.post.update as ReturnType<typeof vi.fn>).mockResolvedValue({ ...row, status: "HIDDEN" })
    const repo = createPrismaContentRepository(db)

    await repo.setPostStatus("post-1", "HIDDEN")

    expect(db.post.update).toHaveBeenCalledWith({
      where: { id: "post-1" },
      data: { status: "HIDDEN" },
    })
  })
})

describe("createPrismaContentRepository.listFeedPosts", () => {
  it("lists visible posts newest-first with default limit 50", async () => {
    const db = makeDb()
    ;(db.post.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([row])
    const repo = createPrismaContentRepository(db)

    const result = await repo.listFeedPosts({})

    expect(db.post.findMany).toHaveBeenCalledWith({
      where: { status: "VISIBLE" },
      orderBy: { createdAt: "desc" },
      take: 50,
    })
    expect(result).toEqual([mapped])
  })

  it("filters by authorIds and excludes hidden authors with provided limit", async () => {
    const db = makeDb()
    ;(db.post.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([row])
    const repo = createPrismaContentRepository(db)

    await repo.listFeedPosts({
      authorIds: ["client-1", "client-2"],
      excludeAuthorIds: ["client-3", "client-4"],
      limit: 10,
    })

    expect(db.post.findMany).toHaveBeenCalledWith({
      where: {
        status: "VISIBLE",
        authorClientId: { in: ["client-1", "client-2"], notIn: ["client-3", "client-4"] },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    })
  })

  it("applies only the exclude filter when no authorIds are provided", async () => {
    const db = makeDb()
    ;(db.post.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([])
    const repo = createPrismaContentRepository(db)

    await repo.listFeedPosts({ excludeAuthorIds: ["client-9"] })

    expect(db.post.findMany).toHaveBeenCalledWith({
      where: { status: "VISIBLE", authorClientId: { notIn: ["client-9"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
    })
  })
})

describe("createPrismaContentRepository.setCommentStatus", () => {
  it("updates the comment status by id", async () => {
    const db = makeDb()
    ;(db.comment.update as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...commentRow,
      status: "REMOVED",
    })
    const repo = createPrismaContentRepository(db)

    await repo.setCommentStatus("comment-1", "REMOVED")

    expect(db.comment.update).toHaveBeenCalledWith({
      where: { id: "comment-1" },
      data: { status: "REMOVED" },
    })
  })
})
