import type { CommentRecord, ContentRepository } from "../ports/content-repository"

export async function listComments(
  deps: { repo: ContentRepository },
  postId: string,
): Promise<CommentRecord[]> {
  const comments = await deps.repo.listComments(postId)
  return comments.filter((comment) => comment.status === "VISIBLE")
}
