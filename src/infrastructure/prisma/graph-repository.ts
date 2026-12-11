/**
 * Prisma adapter for `GraphRepository`: persists social graph edges
 * (follows, blocks, mutes) and answers graph queries.
 */
import type { PrismaClient } from "@prisma/client"
import type { BlockEdge, GraphRepository, MuteEdge } from "@/graph"

export function createPrismaGraphRepository(db: PrismaClient): GraphRepository {
  return {
    async follow(followerId, followeeId) {
      await db.follow.upsert({
        where: {
          followerClientId_followeeClientId: {
            followerClientId: followerId,
            followeeClientId: followeeId,
          },
        },
        create: { followerClientId: followerId, followeeClientId: followeeId },
        update: {},
      })
    },

    async unfollow(followerId, followeeId) {
      await db.follow.deleteMany({
        where: { followerClientId: followerId, followeeClientId: followeeId },
      })
    },

    async block(blockerId, blockedId) {
      await db.$transaction(async (tx) => {
        await tx.block.upsert({
          where: {
            blockerClientId_blockedClientId: {
              blockerClientId: blockerId,
              blockedClientId: blockedId,
            },
          },
          create: { blockerClientId: blockerId, blockedClientId: blockedId },
          update: {},
        })

        await tx.follow.deleteMany({
          where: {
            OR: [
              { followerClientId: blockerId, followeeClientId: blockedId },
              { followerClientId: blockedId, followeeClientId: blockerId },
            ],
          },
        })
      })
    },

    async unblock(blockerId, blockedId) {
      await db.block.deleteMany({
        where: { blockerClientId: blockerId, blockedClientId: blockedId },
      })
    },

    async mute(muterId, mutedId) {
      await db.mute.upsert({
        where: {
          muterClientId_mutedClientId: {
            muterClientId: muterId,
            mutedClientId: mutedId,
          },
        },
        create: { muterClientId: muterId, mutedClientId: mutedId },
        update: {},
      })
    },

    async unmute(muterId, mutedId) {
      await db.mute.deleteMany({
        where: { muterClientId: muterId, mutedClientId: mutedId },
      })
    },

    async isFollowing(followerId, followeeId) {
      const row = await db.follow.findUnique({
        where: {
          followerClientId_followeeClientId: {
            followerClientId: followerId,
            followeeClientId: followeeId,
          },
        },
      })
      return row !== null
    },

    async isBlockedEitherWay(a, b) {
      const row = await db.block.findFirst({
        where: {
          OR: [
            { blockerClientId: a, blockedClientId: b },
            { blockerClientId: b, blockedClientId: a },
          ],
        },
      })
      return row !== null
    },

    async followersOf(clientId) {
      const rows = await db.follow.findMany({
        where: { followeeClientId: clientId },
        select: { followerClientId: true },
      })
      return rows.map((row) => row.followerClientId)
    },

    async followingOf(clientId) {
      const rows = await db.follow.findMany({
        where: { followerClientId: clientId },
        select: { followeeClientId: true },
      })
      return rows.map((row) => row.followeeClientId)
    },

    async blocksInvolving(clientId): Promise<readonly BlockEdge[]> {
      const rows = await db.block.findMany({
        where: {
          OR: [{ blockerClientId: clientId }, { blockedClientId: clientId }],
        },
        select: { blockerClientId: true, blockedClientId: true },
      })
      return rows.map((row) => ({
        blockerId: row.blockerClientId,
        blockedId: row.blockedClientId,
      }))
    },

    async mutesBy(muterId): Promise<readonly MuteEdge[]> {
      const rows = await db.mute.findMany({
        where: { muterClientId: muterId },
        select: { muterClientId: true, mutedClientId: true },
      })
      return rows.map((row) => ({
        muterId: row.muterClientId,
        mutedId: row.mutedClientId,
      }))
    },
  }
}
