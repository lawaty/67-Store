/**
 * Prisma adapter for `ModerationRepository`: reports and moderation actions,
 * mapping unique-constraint violations to domain errors.
 */
import { Prisma, type PrismaClient } from "@prisma/client"
import { AlreadyReportedError } from "@/moderation"
import type {
  ModerationActionRecord,
  ModerationRepository,
  ReportRecord,
} from "@/moderation"

function toReportRecord(row: {
  id: string
  reporterClientId: string
  targetType: "POST" | "COMMENT" | "PROFILE"
  targetId: string
  reason: "HARASSMENT" | "HATE" | "SPAM" | "SEXUAL" | "VIOLENCE" | "SELF_HARM" | "OTHER"
  note: string | null
  status: "OPEN" | "DISMISSED" | "ACTIONED"
  reviewedByClientId: string | null
  createdAt: Date
  reviewedAt: Date | null
}): ReportRecord {
  return {
    id: row.id,
    reporterClientId: row.reporterClientId,
    targetType: row.targetType,
    targetId: row.targetId,
    reason: row.reason,
    note: row.note,
    status: row.status,
    reviewedByClientId: row.reviewedByClientId,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  }
}

function toActionRecord(row: {
  id: string
  targetType: "POST" | "COMMENT" | "PROFILE"
  targetId: string
  action: "DISMISS" | "HIDE" | "REMOVE" | "RESTORE" | "SUSPEND" | "WARN"
  reason: string | null
  actorClientId: string | null
  createdAt: Date
}): ModerationActionRecord {
  return {
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    action: row.action,
    reason: row.reason,
    actorClientId: row.actorClientId,
    createdAt: row.createdAt,
  }
}

export function createPrismaModerationRepository(db: PrismaClient): ModerationRepository {
  return {
    async createReport(input) {
      try {
        const row = await db.report.create({
          data: {
            reporterClientId: input.reporterClientId,
            targetType: input.targetType,
            targetId: input.targetId,
            reason: input.reason,
            note: input.note ?? null,
          },
        })
        return toReportRecord(row)
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new AlreadyReportedError()
        }
        throw error
      }
    },

    async countDistinctReporters(targetType, targetId) {
      const rows = await db.report.groupBy({
        by: ["reporterClientId"],
        where: { targetType, targetId },
      })
      return rows.length
    },

    async findReportById(id) {
      const row = await db.report.findUnique({ where: { id } })
      return row ? toReportRecord(row) : null
    },

    async listOpenReports() {
      const rows = await db.report.findMany({
        where: { status: "OPEN" },
        orderBy: { createdAt: "asc" },
      })
      return rows.map(toReportRecord)
    },

    async setReportStatus(id, status, reviewedByClientId, reviewedAt) {
      try {
        const row = await db.report.update({
          where: { id },
          data: {
            status,
            reviewedByClientId: reviewedByClientId ?? null,
            reviewedAt: reviewedAt ?? null,
          },
        })
        return toReportRecord(row)
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
          return null
        }
        throw error
      }
    },

    async createAction(input) {
      const row = await db.moderationAction.create({
        data: {
          targetType: input.targetType,
          targetId: input.targetId,
          action: input.action,
          reason: input.reason ?? null,
          actorClientId: input.actorClientId,
        },
      })
      return toActionRecord(row)
    },

    async listActions(targetType, targetId) {
      const rows = await db.moderationAction.findMany({
        where: { targetType, targetId },
        orderBy: { createdAt: "asc" },
      })
      return rows.map(toActionRecord)
    },
  }
}
