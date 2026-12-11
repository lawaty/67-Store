import { assertPostBody } from "../domain/content"
import type { ContentRepository, PostRecord } from "../ports/content-repository"

export const POST_RATE_LIMIT = 10
export const POST_RATE_WINDOW_MS = 60 * 60 * 1000

export class RateLimitError extends Error {
  readonly name = "RateLimitError"

  constructor(message = "Post rate limit exceeded") {
    super(message)
  }
}

export async function createPost(
  deps: { repo: ContentRepository; now?: () => Date },
  input: { authorClientId: string; body: string; mediaUrl?: string | null },
): Promise<PostRecord> {
  const body = assertPostBody(input.body)
  const now = deps.now ?? (() => new Date())
  const since = new Date(now().getTime() - POST_RATE_WINDOW_MS)
  const count = await deps.repo.countPostsSince(input.authorClientId, since)
  if (count >= POST_RATE_LIMIT) {
    throw new RateLimitError()
  }

  return deps.repo.createPost({
    authorClientId: input.authorClientId,
    body,
    mediaUrl: input.mediaUrl,
  })
}
