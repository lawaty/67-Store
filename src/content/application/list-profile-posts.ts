import type { ContentRepository, PostRecord } from "../ports/content-repository"

/**
 * Lists visible posts authored by a single profile. Visibility filtering is
 * enforced by the repository's feed listing (VISIBLE only).
 */
export async function listProfilePosts(
  deps: { repo: ContentRepository },
  input: { authorClientId: string; limit?: number },
): Promise<PostRecord[]> {
  return deps.repo.listFeedPosts({
    authorIds: [input.authorClientId],
    limit: input.limit,
  })
}
