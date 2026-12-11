import { assertReactionTarget } from "../domain/content"
import type { ContentRepository, ReactionRecord } from "../ports/content-repository"

export type ReactionTargetInput = {
  postId?: string | null
  commentId?: string | null
}

export async function addReaction(
  deps: { repo: ContentRepository },
  input: {
    clientId: string
    postId?: string | null
    commentId?: string | null
    kind?: string
  },
): Promise<ReactionRecord> {
  assertReactionTarget(input)
  return deps.repo.addReaction({
    clientId: input.clientId,
    postId: input.postId ?? undefined,
    commentId: input.commentId ?? undefined,
    kind: input.kind ?? "like",
  })
}

export async function removeReaction(
  deps: { repo: ContentRepository },
  input: {
    clientId: string
    postId?: string | null
    commentId?: string | null
    kind?: string
  },
): Promise<void> {
  assertReactionTarget(input)
  await deps.repo.removeReaction({
    clientId: input.clientId,
    postId: input.postId ?? undefined,
    commentId: input.commentId ?? undefined,
    kind: input.kind,
  })
}

export async function countReactions(
  deps: { repo: ContentRepository },
  input: {
    postId?: string | null
    commentId?: string | null
    kind?: string
  },
): Promise<number> {
  assertReactionTarget(input)
  return deps.repo.countReactions({
    postId: input.postId ?? undefined,
    commentId: input.commentId ?? undefined,
    kind: input.kind,
  })
}
