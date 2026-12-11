import {
  assertDistinct,
  hiddenAuthorIds as computeHiddenAuthorIds,
  visibleAuthorIds as computeVisibleAuthorIds,
  type BlockEdge,
  type MuteEdge,
} from "@/graph/domain/graph"
import type { GraphRepository } from "@/graph/ports/graph-repository"

export class BlockedRelationshipError extends Error {
  readonly name = "BlockedRelationshipError"

  constructor() {
    super("relationship is blocked")
  }
}

export async function follow(
  deps: { repo: GraphRepository },
  input: { actorId: string; targetId: string },
): Promise<{ created: boolean }> {
  assertDistinct(input.actorId, input.targetId)

  if (await deps.repo.isBlockedEitherWay(input.actorId, input.targetId)) {
    throw new BlockedRelationshipError()
  }

  if (await deps.repo.isFollowing(input.actorId, input.targetId)) {
    return { created: false }
  }

  await deps.repo.follow(input.actorId, input.targetId)
  return { created: true }
}

export async function unfollow(
  deps: { repo: GraphRepository },
  input: { actorId: string; targetId: string },
): Promise<void> {
  assertDistinct(input.actorId, input.targetId)
  await deps.repo.unfollow(input.actorId, input.targetId)
}

export async function block(
  deps: { repo: GraphRepository },
  input: { actorId: string; targetId: string },
): Promise<void> {
  assertDistinct(input.actorId, input.targetId)
  await deps.repo.block(input.actorId, input.targetId)
}

export async function unblock(
  deps: { repo: GraphRepository },
  input: { actorId: string; targetId: string },
): Promise<void> {
  assertDistinct(input.actorId, input.targetId)
  await deps.repo.unblock(input.actorId, input.targetId)
}

export async function mute(
  deps: { repo: GraphRepository },
  input: { actorId: string; targetId: string },
): Promise<void> {
  assertDistinct(input.actorId, input.targetId)
  await deps.repo.mute(input.actorId, input.targetId)
}

export async function unmute(
  deps: { repo: GraphRepository },
  input: { actorId: string; targetId: string },
): Promise<void> {
  assertDistinct(input.actorId, input.targetId)
  await deps.repo.unmute(input.actorId, input.targetId)
}

export async function listFollowers(
  deps: { repo: GraphRepository },
  clientId: string,
): Promise<readonly string[]> {
  return deps.repo.followersOf(clientId)
}

export async function listFollowing(
  deps: { repo: GraphRepository },
  clientId: string,
): Promise<readonly string[]> {
  return deps.repo.followingOf(clientId)
}

export async function blockedBetween(
  deps: { repo: GraphRepository },
  a: string,
  b: string,
): Promise<boolean> {
  return deps.repo.isBlockedEitherWay(a, b)
}

export async function hiddenAuthorIds(
  deps: { repo: GraphRepository },
  viewerId: string,
): Promise<ReadonlySet<string>> {
  const [blocks, mutes]: [readonly BlockEdge[], readonly MuteEdge[]] = await Promise.all([
    deps.repo.blocksInvolving(viewerId),
    deps.repo.mutesBy(viewerId),
  ])
  return computeHiddenAuthorIds(viewerId, blocks, mutes)
}

export async function visibleAuthorIds(
  deps: { repo: GraphRepository },
  viewerId: string,
  candidateIds: ReadonlyArray<string>,
): Promise<string[]> {
  const [blocks, mutes]: [readonly BlockEdge[], readonly MuteEdge[]] = await Promise.all([
    deps.repo.blocksInvolving(viewerId),
    deps.repo.mutesBy(viewerId),
  ])
  return computeVisibleAuthorIds(viewerId, candidateIds, blocks, mutes)
}
