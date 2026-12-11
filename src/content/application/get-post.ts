import type { ContentRepository, PostRecord } from "../ports/content-repository"

export async function getPost(
  deps: { repo: ContentRepository },
  id: string,
): Promise<PostRecord | null> {
  const post = await deps.repo.findPostById(id)
  if (post === null) {
    return null
  }
  if (post.status !== "VISIBLE") {
    return null
  }
  return post
}
