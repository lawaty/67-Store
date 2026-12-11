import type { ContentRepository, PostRecord } from "../ports/content-repository"

export type FeedScope = "following" | "all"

export type FeedGraph = {
  followingOf(clientId: string): Promise<readonly string[]>
  hiddenAuthorIds(clientId: string): Promise<ReadonlySet<string>>
}

export async function listFeed(
  deps: { repo: ContentRepository; graph: FeedGraph },
  input: { viewerClientId: string; scope: FeedScope; limit?: number },
): Promise<PostRecord[]> {
  const hidden = await (input.scope === "following"
    ? deps.graph.followingOf(input.viewerClientId).then(async (following) => {
        if (following.length === 0) {
          return { authorIds: [] as string[], excludeAuthorIds: [] as string[], empty: true }
        }
        const hiddenIds = await deps.graph.hiddenAuthorIds(input.viewerClientId)
        return { authorIds: [...following], excludeAuthorIds: [...hiddenIds], empty: false }
      })
    : deps.graph.hiddenAuthorIds(input.viewerClientId).then((hiddenIds) => ({
        authorIds: undefined as string[] | undefined,
        excludeAuthorIds: [...hiddenIds],
        empty: false,
      })))

  if (hidden.empty) {
    return []
  }

  return deps.repo.listFeedPosts({
    authorIds: hidden.authorIds,
    excludeAuthorIds: hidden.excludeAuthorIds,
    limit: input.limit,
  })
}
