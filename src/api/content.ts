/**
 * Serves content read/write operations for posts, comments, feed, and reactions.
 * Maps domain records to public DTOs, resolving author profiles by client id and
 * falling back to an unknown author when a profile is missing.
 */
import {
  addReaction as addReactionUseCase,
  countReactions as countReactionsUseCase,
  createComment as createCommentUseCase,
  createPost as createPostUseCase,
  getPost as getPostUseCase,
  listComments as listCommentsUseCase,
  listFeed as listFeedUseCase,
  listProfilePosts as listProfilePostsUseCase,
  removeReaction as removeReactionUseCase,
  type CommentRecord,
  type FeedGraph,
  type FeedScope,
  type PostRecord,
  type ReactionTargetInput,
} from "@/content"

export {
  ContentStatusError,
  ContentValidationError,
  PostNotFoundError,
  RateLimitError,
} from "@/content"
export type { ContentStatus } from "@/content"

export type ContentAuthorDto = { handle: string; displayName: string }

export type ContentPostDto = {
  id: string
  author: ContentAuthorDto
  body: string
  mediaUrl: string | null
  createdAt: Date
  editedAt: Date | null
}

export type ContentCommentDto = {
  id: string
  postId: string
  author: ContentAuthorDto
  body: string
  createdAt: Date
}

export type FeedDto = { posts: ContentPostDto[] }

export type ContentProfiles = {
  findByClientId(clientId: string): Promise<{ handle: string; displayName: string } | null>
  findByHandle(handle: string): Promise<{ clientId: string; handle: string; displayName: string; status: "VISIBLE" | "HIDDEN" } | null>
}

export type ContentApiRepo = {
  createPost(input: { authorClientId: string; body: string; mediaUrl?: string | null }): Promise<PostRecord>
  findPostById(id: string): Promise<PostRecord | null>
  countPostsSince(authorClientId: string, since: Date): Promise<number>
  listFeedPosts(input: { authorIds?: readonly string[]; excludeAuthorIds?: readonly string[]; limit?: number }): Promise<PostRecord[]>
  createComment(input: { postId: string; authorClientId: string; body: string }): Promise<CommentRecord>
  findCommentById(id: string): Promise<CommentRecord | null>
  listComments(postId: string): Promise<CommentRecord[]>
  countCommentsSince(authorClientId: string, since: Date): Promise<number>
  addReaction(input: { clientId: string; postId?: string | null; commentId?: string | null; kind?: string }): Promise<import("@/content").ReactionRecord>
  removeReaction(input: { clientId: string; postId?: string | null; commentId?: string | null; kind?: string }): Promise<void>
  countReactions(input: { postId?: string | null; commentId?: string | null; kind?: string }): Promise<number>
  setPostStatus(id: string, status: import("@/content").ContentStatus): Promise<void>
  setCommentStatus(id: string, status: import("@/content").ContentStatus): Promise<void>
}

const UNKNOWN_AUTHOR: ContentAuthorDto = { handle: "unknown", displayName: "Unknown" }

async function resolveAuthor(
  profiles: ContentProfiles,
  clientId: string,
  cache: Map<string, ContentAuthorDto>,
): Promise<ContentAuthorDto> {
  const cached = cache.get(clientId)
  if (cached) return cached
  const profile = await profiles.findByClientId(clientId)
  const author: ContentAuthorDto = profile
    ? { handle: profile.handle, displayName: profile.displayName }
    : UNKNOWN_AUTHOR
  cache.set(clientId, author)
  return author
}

async function toPostDto(
  profiles: ContentProfiles,
  post: PostRecord,
  cache: Map<string, ContentAuthorDto>,
): Promise<ContentPostDto> {
  return {
    id: post.id,
    author: await resolveAuthor(profiles, post.authorClientId, cache),
    body: post.body,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt,
    editedAt: post.editedAt,
  }
}

async function toCommentDto(
  profiles: ContentProfiles,
  comment: CommentRecord,
  cache: Map<string, ContentAuthorDto>,
): Promise<ContentCommentDto> {
  return {
    id: comment.id,
    postId: comment.postId,
    author: await resolveAuthor(profiles, comment.authorClientId, cache),
    body: comment.body,
    createdAt: comment.createdAt,
  }
}

export function createContentApi({
  repo,
  graph,
  profiles,
}: {
  repo: ContentApiRepo
  graph: FeedGraph
  profiles: ContentProfiles
}) {
  return {
    async createPost(
      actorId: string,
      input: { body: string; mediaUrl?: string | null },
    ): Promise<ContentPostDto> {
      const post = await createPostUseCase({ repo }, { authorClientId: actorId, body: input.body, mediaUrl: input.mediaUrl })
      return toPostDto(profiles, post, new Map())
    },

    async getPost(id: string): Promise<ContentPostDto | null> {
      const post = await getPostUseCase({ repo }, id)
      if (post === null) return null
      return toPostDto(profiles, post, new Map())
    },

    async listComments(postId: string): Promise<ContentCommentDto[]> {
      const comments = await listCommentsUseCase({ repo }, postId)
      const cache = new Map<string, ContentAuthorDto>()
      return Promise.all(comments.map((comment) => toCommentDto(profiles, comment, cache)))
    },

    async createComment(
      actorId: string,
      input: { postId: string; body: string },
    ): Promise<ContentCommentDto> {
      const comment = await createCommentUseCase(
        { repo },
        { postId: input.postId, authorClientId: actorId, body: input.body },
      )
      return toCommentDto(profiles, comment, new Map())
    },

    async listFeed(viewerId: string, scope: FeedScope, limit?: number): Promise<FeedDto> {
      const posts = await listFeedUseCase({ repo, graph }, { viewerClientId: viewerId, scope, limit })
      const cache = new Map<string, ContentAuthorDto>()
      return { posts: await Promise.all(posts.map((post) => toPostDto(profiles, post, cache))) }
    },

    async listAuthorPosts(handle: string, limit?: number): Promise<FeedDto | null> {
      const profile = await profiles.findByHandle(handle)
      if (profile === null || profile.status !== "VISIBLE") return null
      const posts = await listProfilePostsUseCase({ repo }, { authorClientId: profile.clientId, limit })
      const cache = new Map<string, ContentAuthorDto>()
      return { posts: await Promise.all(posts.map((post) => toPostDto(profiles, post, cache))) }
    },

    async addReaction(actorId: string, target: ReactionTargetInput) {
      return addReactionUseCase({ repo }, { clientId: actorId, ...target })
    },

    async removeReaction(actorId: string, target: ReactionTargetInput) {
      return removeReactionUseCase({ repo }, { clientId: actorId, ...target })
    },

    async countReactions(target: ReactionTargetInput) {
      return countReactionsUseCase({ repo }, target)
    },
  }
}
