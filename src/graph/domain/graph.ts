export type FollowEdge = { readonly followerId: string; readonly followeeId: string }

export type BlockEdge = { readonly blockerId: string; readonly blockedId: string }

export type MuteEdge = { readonly muterId: string; readonly mutedId: string }

export class SelfEdgeError extends Error {
  readonly name = "SelfEdgeError"

  constructor() {
    super("actor and target must be different")
  }
}

export function assertDistinct(actorId: string, targetId: string): void {
  if (actorId === targetId) {
    throw new SelfEdgeError()
  }
}

export function blockedBetween(
  a: string,
  b: string,
  blocks: ReadonlyArray<BlockEdge>,
): boolean {
  for (const block of blocks) {
    if (
      (block.blockerId === a && block.blockedId === b) ||
      (block.blockerId === b && block.blockedId === a)
    ) {
      return true
    }
  }
  return false
}

export function hiddenAuthorIds(
  viewerId: string,
  blocks: ReadonlyArray<BlockEdge>,
  mutes: ReadonlyArray<MuteEdge>,
): ReadonlySet<string> {
  const hidden = new Set<string>()

  for (const block of blocks) {
    if (block.blockerId === viewerId) {
      hidden.add(block.blockedId)
    } else if (block.blockedId === viewerId) {
      hidden.add(block.blockerId)
    }
  }

  for (const mute of mutes) {
    if (mute.muterId === viewerId) {
      hidden.add(mute.mutedId)
    }
  }

  return hidden
}

export function visibleAuthorIds(
  viewerId: string,
  candidateIds: ReadonlyArray<string>,
  blocks: ReadonlyArray<BlockEdge>,
  mutes: ReadonlyArray<MuteEdge>,
): string[] {
  const hidden = hiddenAuthorIds(viewerId, blocks, mutes)
  const seen = new Set<string>()
  const visible: string[] = []

  for (const candidateId of candidateIds) {
    if (hidden.has(candidateId) || seen.has(candidateId)) {
      continue
    }
    seen.add(candidateId)
    visible.push(candidateId)
  }

  return visible
}
