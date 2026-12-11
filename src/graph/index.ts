/**
 * Graph bounded context: relationships and social graph edges.
 */
export {
  BlockedRelationshipError,
  follow,
  unfollow,
  block,
  unblock,
  mute,
  unmute,
  listFollowers,
  listFollowing,
  blockedBetween,
  hiddenAuthorIds,
  visibleAuthorIds,
} from "./application/graph-service"

export {
  SelfEdgeError,
  assertDistinct,
  blockedBetween as blockedBetweenEdges,
  hiddenAuthorIds as hiddenAuthorIdsFromEdges,
  visibleAuthorIds as visibleAuthorIdsFromEdges,
} from "./domain/graph"
export type { FollowEdge, BlockEdge, MuteEdge } from "./domain/graph"

export type { GraphRepository } from "./ports/graph-repository"
