export type ContentStatus = "VISIBLE" | "HIDDEN" | "REMOVED"

export const POST_MAX_LENGTH = 2000
export const COMMENT_MAX_LENGTH = 1000

export class ContentValidationError extends Error {
  readonly name = "ContentValidationError"

  constructor(message: string) {
    super(message)
  }
}

export class ContentStatusError extends Error {
  readonly name = "ContentStatusError"

  constructor(message: string) {
    super(message)
  }
}

export function normalizeBody(body: string): string {
  return body.trim()
}

export function assertPostBody(body: string): string {
  const normalized = normalizeBody(body)
  if (normalized.length === 0) {
    throw new ContentValidationError("Post body must not be empty")
  }
  if (normalized.length > POST_MAX_LENGTH) {
    throw new ContentValidationError(
      `Post body must be at most ${POST_MAX_LENGTH} characters`,
    )
  }
  return normalized
}

export function assertCommentBody(body: string): string {
  const normalized = normalizeBody(body)
  if (normalized.length === 0) {
    throw new ContentValidationError("Comment body must not be empty")
  }
  if (normalized.length > COMMENT_MAX_LENGTH) {
    throw new ContentValidationError(
      `Comment body must be at most ${COMMENT_MAX_LENGTH} characters`,
    )
  }
  return normalized
}

export function assertCanComment(status: ContentStatus): void {
  if (status !== "VISIBLE") {
    throw new ContentStatusError(
      "Comments are allowed only on VISIBLE content",
    )
  }
}

function isPresentTarget(value: string | null | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0
}

export function assertReactionTarget(input: {
  postId?: string | null
  commentId?: string | null
}): void {
  const hasPost = isPresentTarget(input.postId)
  const hasComment = isPresentTarget(input.commentId)

  if (hasPost === hasComment) {
    throw new ContentValidationError(
      "Reaction target must reference exactly one of postId or commentId",
    )
  }
}
