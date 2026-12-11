import { describe, expect, it } from "vitest"
import type { CommentRecord, ContentRepository, ContentStatus, FeedScope, PostRecord, ReactionRecord } from "@/content"
import { createContentApi } from "./content"

class InMemoryContentRepo implements ContentRepository {
  private postSeq = 0
  private commentSeq = 0
  private reactionSeq = 0
  readonly posts: PostRecord[] = []
  readonly comments: CommentRecord[] = []
  readonly reactions: ReactionRecord[] = []

  async createPost(input: { authorClientId: string; body: string; mediaUrl?: string | null }): Promise<PostRecord> {
    this.postSeq += 1
    const row: PostRecord = {
      id: `p-${this.postSeq}`,
      authorClientId: input.authorClientId,
      body: input.body,
      mediaUrl: input.mediaUrl ?? null,
      status: "VISIBLE",
      createdAt: new Date(`2026-01-01T00:00:0${this.postSeq}.000Z`),
      editedAt: null,
    }
    this.posts.push(row)
    return row
  }

  async findPostById(id: string): Promise<PostRecord | null> {
    return this.posts.find((p) => p.id === id) ?? null
  }

  async countPostsSince(_authorClientId: string, _since: Date): Promise<number> {
    return 0
  }

  async listFeedPosts(input: { authorIds?: readonly string[]; excludeAuthorIds?: readonly string[]; limit?: number }): Promise<PostRecord[]> {
    let rows = this.posts.filter((p) => p.status === "VISIBLE")
    if (input.authorIds) {
      const allowed = new Set(input.authorIds)
      rows = rows.filter((p) => allowed.has(p.authorClientId))
    }
    if (input.excludeAuthorIds && input.excludeAuthorIds.length > 0) {
      const excluded = new Set(input.excludeAuthorIds)
      rows = rows.filter((p) => !excluded.has(p.authorClientId))
    }
    rows = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    if (input.limit !== undefined) rows = rows.slice(0, input.limit)
    return rows
  }

  async createComment(input: { postId: string; authorClientId: string; body: string }): Promise<CommentRecord> {
    this.commentSeq += 1
    const row: CommentRecord = {
      id: `c-${this.commentSeq}`,
      postId: input.postId,
      authorClientId: input.authorClientId,
      body: input.body,
      status: "VISIBLE",
      createdAt: new Date(`2026-01-02T00:00:0${this.commentSeq}.000Z`),
    }
    this.comments.push(row)
    return row
  }

  async findCommentById(id: string): Promise<CommentRecord | null> {
    return this.comments.find((c) => c.id === id) ?? null
  }

  async listComments(postId: string): Promise<CommentRecord[]> {
    return this.comments.filter((c) => c.postId === postId)
  }

  async countCommentsSince(_authorClientId: string, _since: Date): Promise<number> {
    return 0
  }

  async addReaction(input: { clientId: string; postId?: string | null; commentId?: string | null; kind?: string }): Promise<ReactionRecord> {
    const kind = input.kind ?? "like"
    const existing = this.reactions.find(
      (r) =>
        r.clientId === input.clientId &&
        (r.postId ?? null) === (input.postId ?? null) &&
        (r.commentId ?? null) === (input.commentId ?? null) &&
        r.kind === kind,
    )
    if (existing) return existing
    this.reactionSeq += 1
    const row: ReactionRecord = {
      id: `r-${this.reactionSeq}`,
      clientId: input.clientId,
      postId: input.postId ?? null,
      commentId: input.commentId ?? null,
      kind,
      createdAt: new Date(`2026-01-03T00:00:0${this.reactionSeq}.000Z`),
    }
    this.reactions.push(row)
    return row
  }

  async removeReaction(input: { clientId: string; postId?: string | null; commentId?: string | null; kind?: string }): Promise<void> {
    const kind = input.kind ?? "like"
    const idx = this.reactions.findIndex(
      (r) =>
        r.clientId === input.clientId &&
        (r.postId ?? null) === (input.postId ?? null) &&
        (r.commentId ?? null) === (input.commentId ?? null) &&
        r.kind === kind,
    )
    if (idx >= 0) this.reactions.splice(idx, 1)
  }

  async countReactions(input: { postId?: string | null; commentId?: string | null; kind?: string }): Promise<number> {
    return this.reactions.filter(
      (r) =>
        (input.postId === undefined || (r.postId ?? null) === (input.postId ?? null)) &&
        (input.commentId === undefined || (r.commentId ?? null) === (input.commentId ?? null)) &&
        (input.kind === undefined || r.kind === input.kind),
    ).length
  }

  async setPostStatus(id: string, status: ContentStatus): Promise<void> {
    const post = this.posts.find((p) => p.id === id)
    if (post) post.status = status
  }

  async setCommentStatus(id: string, status: ContentStatus): Promise<void> {
    const comment = this.comments.find((c) => c.id === id)
    if (comment) comment.status = status
  }
}

class InMemoryGraph {
  constructor(
    private readonly following: Record<string, string[]> = {},
    private readonly hidden: Record<string, string[]> = {},
  ) {}

  async followingOf(clientId: string): Promise<readonly string[]> {
    return this.following[clientId] ?? []
  }

  async hiddenAuthorIds(clientId: string): Promise<ReadonlySet<string>> {
    return new Set(this.hidden[clientId] ?? [])
  }
}

class InMemoryProfiles {
  private readonly byClientId = new Map<string, { handle: string; displayName: string }>()
  private readonly byHandle = new Map<
    string,
    { clientId: string; handle: string; displayName: string; status: "VISIBLE" | "HIDDEN" }
  >()

  seed(clientId: string, profile: { handle: string; displayName: string; status?: "VISIBLE" | "HIDDEN" }): void {
    this.byClientId.set(clientId, { handle: profile.handle, displayName: profile.displayName })
    this.byHandle.set(profile.handle, {
      clientId,
      handle: profile.handle,
      displayName: profile.displayName,
      status: profile.status ?? "VISIBLE",
    })
  }

  async findByClientId(clientId: string): Promise<{ handle: string; displayName: string } | null> {
    return this.byClientId.get(clientId) ?? null
  }

  async findByHandle(
    handle: string,
  ): Promise<{ clientId: string; handle: string; displayName: string; status: "VISIBLE" | "HIDDEN" } | null> {
    return this.byHandle.get(handle) ?? null
  }
}

describe("createContentApi", () => {
  it("createPost maps author profile to DTO", async () => {
    const repo = new InMemoryContentRepo()
    const graph = new InMemoryGraph()
    const profiles = new InMemoryProfiles()
    profiles.seed("u1", { handle: "alice", displayName: "Alice" })
    const api = createContentApi({ repo, graph, profiles })

    const dto = await api.createPost("u1", { body: "Hello world", mediaUrl: "https://img" })

    expect(dto).toEqual({
      id: "p-1",
      author: { handle: "alice", displayName: "Alice" },
      body: "Hello world",
      mediaUrl: "https://img",
      createdAt: new Date("2026-01-01T00:00:01.000Z"),
      editedAt: null,
    })
  })

  it("getPost returns null for missing post", async () => {
    const api = createContentApi({ repo: new InMemoryContentRepo(), graph: new InMemoryGraph(), profiles: new InMemoryProfiles() })

    await expect(api.getPost("missing")).resolves.toBeNull()
  })

  it("getPost maps existing post and uses unknown author fallback when profile missing", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push({
      id: "p1",
      authorClientId: "u-missing",
      body: "orphaned",
      mediaUrl: null,
      status: "VISIBLE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      editedAt: null,
    })
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles: new InMemoryProfiles() })

    const dto = await api.getPost("p1")

    expect(dto?.author).toEqual({ handle: "unknown", displayName: "Unknown" })
    expect(dto?.body).toBe("orphaned")
  })

  it("listComments maps comment authors", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push({
      id: "p1",
      authorClientId: "u1",
      body: "post",
      mediaUrl: null,
      status: "VISIBLE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      editedAt: null,
    })
    repo.comments.push(
      { id: "c1", postId: "p1", authorClientId: "u1", body: "first", status: "VISIBLE", createdAt: new Date("2026-01-02T00:00:01.000Z") },
      { id: "c2", postId: "p1", authorClientId: "u2", body: "second", status: "VISIBLE", createdAt: new Date("2026-01-02T00:00:02.000Z") },
    )
    const profiles = new InMemoryProfiles()
    profiles.seed("u1", { handle: "alice", displayName: "Alice" })
    profiles.seed("u2", { handle: "bob", displayName: "Bob" })
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles })

    const comments = await api.listComments("p1")

    expect(comments).toEqual([
      { id: "c1", postId: "p1", author: { handle: "alice", displayName: "Alice" }, body: "first", createdAt: new Date("2026-01-02T00:00:01.000Z") },
      { id: "c2", postId: "p1", author: { handle: "bob", displayName: "Bob" }, body: "second", createdAt: new Date("2026-01-02T00:00:02.000Z") },
    ])
  })

  it("createComment maps author and returns dto", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push({
      id: "p1",
      authorClientId: "u1",
      body: "post",
      mediaUrl: null,
      status: "VISIBLE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      editedAt: null,
    })
    const profiles = new InMemoryProfiles()
    profiles.seed("u2", { handle: "bob", displayName: "Bob" })
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles })

    const dto = await api.createComment("u2", { postId: "p1", body: "nice" })

    expect(dto).toMatchObject({
      id: "c-1",
      postId: "p1",
      author: { handle: "bob", displayName: "Bob" },
      body: "nice",
    })
  })

  it("listFeed following vs all scopes pass through graph semantics", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push(
      { id: "p1", authorClientId: "u1", body: "from u1", mediaUrl: null, status: "VISIBLE", createdAt: new Date("2026-01-01T00:00:01.000Z"), editedAt: null },
      { id: "p2", authorClientId: "u2", body: "from u2", mediaUrl: null, status: "VISIBLE", createdAt: new Date("2026-01-01T00:00:02.000Z"), editedAt: null },
      { id: "p3", authorClientId: "u3", body: "from u3 hidden", mediaUrl: null, status: "VISIBLE", createdAt: new Date("2026-01-01T00:00:03.000Z"), editedAt: null },
    )
    const graph = new InMemoryGraph({ viewer: ["u1", "u2"] }, { viewer: ["u3"] })
    const profiles = new InMemoryProfiles()
    profiles.seed("u1", { handle: "alice", displayName: "Alice" })
    profiles.seed("u2", { handle: "bob", displayName: "Bob" })
    profiles.seed("u3", { handle: "mallory", displayName: "Mallory" })
    const api = createContentApi({ repo, graph, profiles })

    const following = await api.listFeed("viewer", "following")
    const all = await api.listFeed("viewer", "all")

    expect(following.posts.map((p) => p.id)).toEqual(["p2", "p1"])
    expect(all.posts.map((p) => p.id)).toEqual(["p2", "p1"]) // u3 hidden in both scopes

    // verify author mapping on feed items
    expect(following.posts[0]?.author).toEqual({ handle: "bob", displayName: "Bob" })
  })

  it("reactions pass through to domain/repo", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push({
      id: "p1",
      authorClientId: "u1",
      body: "post",
      mediaUrl: null,
      status: "VISIBLE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      editedAt: null,
    })
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles: new InMemoryProfiles() })

    const added = await api.addReaction("u2", { postId: "p1" })
    expect(added.postId).toBe("p1")
    expect(added.clientId).toBe("u2")

    await expect(api.countReactions({ postId: "p1" })).resolves.toBe(1)

    await api.removeReaction("u2", { postId: "p1" })
    await expect(api.countReactions({ postId: "p1" })).resolves.toBe(0)
  })

  it("unknown author fallback used when profile is missing", async () => {
    const repo = new InMemoryContentRepo()
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles: new InMemoryProfiles() })

    const post = await api.createPost("ghost", { body: "hi" })

    expect(post.author).toEqual({ handle: "unknown", displayName: "Unknown" })
  })

  it("listAuthorPosts returns null for unknown handle", async () => {
    const api = createContentApi({ repo: new InMemoryContentRepo(), graph: new InMemoryGraph(), profiles: new InMemoryProfiles() })

    await expect(api.listAuthorPosts("missing")).resolves.toBeNull()
  })

  it("listAuthorPosts returns null for hidden profile", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push({
      id: "p1",
      authorClientId: "u1",
      body: "secret",
      mediaUrl: null,
      status: "VISIBLE",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      editedAt: null,
    })
    const profiles = new InMemoryProfiles()
    profiles.seed("u1", { handle: "alice", displayName: "Alice", status: "HIDDEN" })
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles })

    await expect(api.listAuthorPosts("alice")).resolves.toBeNull()
  })

  it("listAuthorPosts returns visible wall posts for a visible profile", async () => {
    const repo = new InMemoryContentRepo()
    repo.posts.push(
      { id: "p1", authorClientId: "u1", body: "first", mediaUrl: null, status: "VISIBLE", createdAt: new Date("2026-01-01T00:00:01.000Z"), editedAt: null },
      { id: "p2", authorClientId: "u2", body: "other author", mediaUrl: null, status: "VISIBLE", createdAt: new Date("2026-01-01T00:00:02.000Z"), editedAt: null },
      { id: "p3", authorClientId: "u1", body: "hidden", mediaUrl: null, status: "HIDDEN", createdAt: new Date("2026-01-01T00:00:03.000Z"), editedAt: null },
      { id: "p4", authorClientId: "u1", body: "second", mediaUrl: "https://img", status: "VISIBLE", createdAt: new Date("2026-01-01T00:00:04.000Z"), editedAt: null },
    )
    const profiles = new InMemoryProfiles()
    profiles.seed("u1", { handle: "alice", displayName: "Alice" })
    profiles.seed("u2", { handle: "bob", displayName: "Bob" })
    const api = createContentApi({ repo, graph: new InMemoryGraph(), profiles })

    const result = await api.listAuthorPosts("alice")

    expect(result?.posts.map((p) => ({ id: p.id, body: p.body, handle: p.author.handle }))).toEqual([
      { id: "p4", body: "second", handle: "alice" },
      { id: "p1", body: "first", handle: "alice" },
    ])
  })
})
