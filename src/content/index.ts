/**
 * Content bounded context: user/content publishing and retrieval.
 */
export { assertCanComment, assertCommentBody, assertPostBody, assertReactionTarget, COMMENT_MAX_LENGTH, ContentStatusError, ContentValidationError, normalizeBody, POST_MAX_LENGTH } from "./domain/content"
export type { ContentStatus } from "./domain/content"

export type { CommentRecord, ContentRepository, PostRecord, ReactionRecord } from "./ports/content-repository"

export { createComment, COMMENT_RATE_LIMIT, COMMENT_RATE_WINDOW_MS, PostNotFoundError } from "./application/create-comment"
export { createPost, POST_RATE_LIMIT, POST_RATE_WINDOW_MS, RateLimitError } from "./application/create-post"
export { getPost } from "./application/get-post"
export { listComments } from "./application/list-comments"
export { addReaction, countReactions, removeReaction } from "./application/react"
export type { ReactionTargetInput } from "./application/react"
export { setContentStatus } from "./application/set-content-status"
export type { SetContentStatusInput } from "./application/set-content-status"
export { listFeed } from "./application/feed"
export type { FeedGraph, FeedScope } from "./application/feed"
export { listProfilePosts } from "./application/list-profile-posts"
