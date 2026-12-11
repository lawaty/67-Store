import type { ContentStatus } from "@/content/domain/content"

export type PostRecord = {
  id: string
  authorClientId: string
  body: string
  mediaUrl: string | null
  status: ContentStatus
  createdAt: Date
  editedAt: Date | null
}

export type CommentRecord = {
  id: string
  postId: string
  authorClientId: string
  body: string
  status: ContentStatus
  createdAt: Date
}

export type ReactionRecord = {
  id: string
  clientId: string
  postId: string | null
  commentId: string | null
  kind: string
  createdAt: Date
}

export interface ContentRepository {
  createPost(input: {
    authorClientId: string
    body: string
    mediaUrl?: string | null
  }): Promise<PostRecord>
  findPostById(id: string): Promise<PostRecord | null>
  countPostsSince(authorClientId: string, since: Date): Promise<number>
  listFeedPosts(input: {
    authorIds?: readonly string[]
    excludeAuthorIds?: readonly string[]
    limit?: number
  }): Promise<PostRecord[]>

  createComment(input: {
    postId: string
    authorClientId: string
    body: string
  }): Promise<CommentRecord>
  findCommentById(id: string): Promise<CommentRecord | null>
  listComments(postId: string): Promise<CommentRecord[]>
  countCommentsSince(authorClientId: string, since: Date): Promise<number>

  addReaction(input: {
    clientId: string
    postId?: string | null
    commentId?: string | null
    kind?: string
  }): Promise<ReactionRecord>
  removeReaction(input: {
    clientId: string
    postId?: string | null
    commentId?: string | null
    kind?: string
  }): Promise<void>
  countReactions(input: {
    postId?: string | null
    commentId?: string | null
    kind?: string
  }): Promise<number>

  setPostStatus(id: string, status: ContentStatus): Promise<void>
  setCommentStatus(id: string, status: ContentStatus): Promise<void>
}
