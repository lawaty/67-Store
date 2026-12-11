import { assertCanComment, assertCommentBody } from "../domain/content"
import type { CommentRecord, ContentRepository } from "../ports/content-repository"
import { RateLimitError } from "./create-post"

export const COMMENT_RATE_LIMIT = 60
export const COMMENT_RATE_WINDOW_MS = 60 * 60 * 1000

export class PostNotFoundError extends Error {
  readonly name = "PostNotFoundError"
}

export async function createComment(
  deps: { repo: ContentRepository; now?: () => Date },
  input: { postId: string; authorClientId: string; body: string },
): Promise<CommentRecord> {
  const body = assertCommentBody(input.body)
  const post = await deps.repo.findPostById(input.postId)
  if (post === null) {
    throw new PostNotFoundError()
  }
  assertCanComment(post.status)
  const now = deps.now ?? (() => new Date())
  const since = new Date(now().getTime() - COMMENT_RATE_WINDOW_MS)
  const count = await deps.repo.countCommentsSince(input.authorClientId, since)
  if (count >= COMMENT_RATE_LIMIT) {
    throw new RateLimitError()
  }
  return deps.repo.createComment({
    postId: input.postId,
    authorClientId: input.authorClientId,
    body,
  })
}
