import type { BlockEdge, MuteEdge } from "@/graph/domain/graph"

export interface GraphRepository {
  follow(followerId: string, followeeId: string): Promise<void>
  unfollow(followerId: string, followeeId: string): Promise<void>
  block(blockerId: string, blockedId: string): Promise<void>
  unblock(blockerId: string, blockedId: string): Promise<void>
  mute(muterId: string, mutedId: string): Promise<void>
  unmute(muterId: string, mutedId: string): Promise<void>
  isFollowing(followerId: string, followeeId: string): Promise<boolean>
  isBlockedEitherWay(a: string, b: string): Promise<boolean>
  followersOf(clientId: string): Promise<readonly string[]>
  followingOf(clientId: string): Promise<readonly string[]>
  blocksInvolving(clientId: string): Promise<readonly BlockEdge[]>
  mutesBy(muterId: string): Promise<readonly MuteEdge[]>
}
