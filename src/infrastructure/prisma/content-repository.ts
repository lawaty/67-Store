/**
 * Prisma adapter for `ContentRepository`: reads and writes Post, Comment and
 * Reaction records.
 */
import type { PrismaClient } from "@prisma/client"
import type {
  CommentRecord,
  ContentRepository,
  PostRecord,
  ReactionRecord,
} from "@/content"

function toPostRecord(row: {
  id: string
  authorClientId: string
  body: string
  mediaUrl: string | null
  status: "VISIBLE" | "HIDDEN" | "REMOVED"
  createdAt: Date
  editedAt: Date | null
}): PostRecord {
  return {
    id: row.id,
    authorClientId: row.authorClientId,
    body: row.body,
    mediaUrl: row.mediaUrl,
    status: row.status,
    createdAt: row.createdAt,
    editedAt: row.editedAt,
  }
}

function toCommentRecord(row: {
  id: string
  postId: string
  authorClientId: string
  body: string
  status: "VISIBLE" | "HIDDEN" | "REMOVED"
  createdAt: Date
}): CommentRecord {
  return {
    id: row.id,
    postId: row.postId,
    authorClientId: row.authorClientId,
    body: row.body,
    status: row.status,
    createdAt: row.createdAt,
  }
}

function toReactionRecord(row: {
  id: string
  clientId: string
  postId: string | null
  commentId: string | null
  kind: string
  createdAt: Date
}): ReactionRecord {
  return {
    id: row.id,
    clientId: row.clientId,
    postId: row.postId,
    commentId: row.commentId,
    kind: row.kind,
    createdAt: row.createdAt,
  }
}

function reactionKind(kind?: string): string {
  return kind ?? "like"
}

export function createPrismaContentRepository(db: PrismaClient): ContentRepository {
  return {
    async createPost(input) {
      const row = await db.post.create({
        data: {
          authorClientId: input.authorClientId,
          body: input.body,
          mediaUrl: input.mediaUrl ?? null,
        },
      })
      return toPostRecord(row)
    },

    async findPostById(id) {
      const row = await db.post.findUnique({ where: { id } })
      return row === null ? null : toPostRecord(row)
    },

    async countPostsSince(authorClientId, since) {
      return db.post.count({
        where: {
          authorClientId,
          createdAt: { gte: since },
        },
      })
    },

    async listFeedPosts(input) {
      const authorIds = input.authorIds ? [...input.authorIds] : undefined
      const excludeAuthorIds = input.excludeAuthorIds ? [...input.excludeAuthorIds] : undefined
      const authorClientId =
        authorIds !== undefined || excludeAuthorIds !== undefined
          ? {
              ...(authorIds !== undefined ? { in: authorIds } : {}),
              ...(excludeAuthorIds !== undefined ? { notIn: excludeAuthorIds } : {}),
            }
          : undefined

      const rows = await db.post.findMany({
        where: {
          status: "VISIBLE",
          ...(authorClientId !== undefined ? { authorClientId } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: input.limit ?? 50,
      })
      return rows.map(toPostRecord)
    },

    async countCommentsSince(authorClientId, since) {
      return db.comment.count({
        where: {
          authorClientId,
          createdAt: { gte: since },
        },
      })
    },

    async createComment(input) {
      const row = await db.comment.create({
        data: {
          postId: input.postId,
          authorClientId: input.authorClientId,
          body: input.body,
        },
      })
      return toCommentRecord(row)
    },

    async findCommentById(id) {
      const row = await db.comment.findUnique({ where: { id } })
      return row === null ? null : toCommentRecord(row)
    },

    async listComments(postId) {
      const rows = await db.comment.findMany({
        where: { postId },
        orderBy: { createdAt: "asc" },
      })
      return rows.map(toCommentRecord)
    },

    async addReaction(input) {
      const kind = reactionKind(input.kind)
      if (input.commentId != null) {
        const row = await db.reaction.upsert({
          where: {
            clientId_commentId_kind: {
              clientId: input.clientId,
              commentId: input.commentId,
              kind,
            },
          },
          create: {
            clientId: input.clientId,
            postId: null,
            commentId: input.commentId,
            kind,
          },
          update: {},
        })
        return toReactionRecord(row)
      }

      const row = await db.reaction.upsert({
        where: {
          clientId_postId_kind: {
            clientId: input.clientId,
            postId: input.postId as string,
            kind,
          },
        },
        create: {
          clientId: input.clientId,
          postId: input.postId ?? null,
          commentId: null,
          kind,
        },
        update: {},
      })
      return toReactionRecord(row)
    },

    async removeReaction(input) {
      const kind = reactionKind(input.kind)
      if (input.commentId != null) {
        await db.reaction.deleteMany({
          where: { clientId: input.clientId, commentId: input.commentId, kind },
        })
        return
      }

      await db.reaction.deleteMany({
        where: { clientId: input.clientId, postId: input.postId ?? null, kind },
      })
    },

    async countReactions(input) {
      const kind = reactionKind(input.kind)
      if (input.commentId != null) {
        return db.reaction.count({
          where: { commentId: input.commentId, kind },
        })
      }

      return db.reaction.count({
        where: { postId: input.postId ?? null, kind },
      })
    },

    async setPostStatus(id, status) {
      await db.post.update({
        where: { id },
        data: { status },
      })
    },

    async setCommentStatus(id, status) {
      await db.comment.update({
        where: { id },
        data: { status },
      })
    },
  }
}
