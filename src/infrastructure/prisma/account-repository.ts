/**
 * Prisma adapter for `AccountRepository`: persists client accounts and
 * per-account preferences, upserting preferences by account and key.
 */
import type { PrismaClient } from "@prisma/client"
import { AccountRepository, ClientAccount } from "@/accounts"

function map(row: { id: string; clientId: string; email: string; username: string; avatar: string | null; passwordHash: string }): ClientAccount {
  return { id: row.id, clientId: row.clientId, email: row.email, username: row.username, avatar: row.avatar, passwordHash: row.passwordHash }
}

export function createPrismaAccountRepository(db: PrismaClient): AccountRepository {
  return {
    findByEmail: async (email: string) => {
      const row = await db.clientAccount.findUnique({ where: { email } })
      if (row === null) return null
      return map(row)
    },
    findById: async (id: string) => {
      const row = await db.clientAccount.findUnique({ where: { id } })
      if (row === null) return null
      return map(row)
    },
    create: async (input) => {
      const row = await db.clientAccount.create({ data: input })
      return map(row)
    },
    updateUsername: async (id: string, username: string) => {
      await db.clientAccount.update({ where: { id }, data: { username } })
    },
    updateAvatar: async (id: string, avatar: string | null) => {
      await db.clientAccount.update({ where: { id }, data: { avatar } })
    },
    list: async (input: { skip: number; take: number; q?: string }) => {
      const where = input.q !== undefined && input.q !== "" ? { email: { contains: input.q, mode: "insensitive" as const } } : undefined
      const [rows, total] = await Promise.all([
        db.clientAccount.findMany({
          ...(where ? { where } : {}),
          skip: input.skip,
          take: input.take,
          orderBy: { createdAt: "desc" },
          include: { client: { include: { wallet: true } } },
        }),
        db.clientAccount.count(where ? { where } : undefined),
      ])
      return {
        rows: rows.map((row) => ({
          id: row.id,
          clientId: row.clientId,
          username: row.username,
          email: row.email,
          coinBalance: row.client.wallet?.coinBalance ?? 0,
          createdAt: row.createdAt.toISOString(),
        })),
        total,
      }
    },
    listPreferences: async (accountId: string) => {
      const rows = await db.preference.findMany({ where: { accountId } })
      const result: Record<string, string> = {}
      for (const row of rows) {
        result[row.key] = row.value
      }
      return result
    },
    setPreference: async (accountId: string, key: string, value: string) => {
      await db.preference.upsert({
        where: { accountId_key: { accountId, key } },
        create: { accountId, key, value },
        update: { value },
      })
    },
  }
}
