import type { ContentStatus } from "../domain/content"
import type { ContentRepository } from "../ports/content-repository"

export type SetContentStatusInput = {
  targetType: "POST" | "COMMENT"
  targetId: string
  status: ContentStatus
}

export async function setContentStatus(
  deps: { repo: ContentRepository },
  input: SetContentStatusInput,
): Promise<void> {
  if (input.targetType === "POST") {
    await deps.repo.setPostStatus(input.targetId, input.status)
    return
  }

  await deps.repo.setCommentStatus(input.targetId, input.status)
}
