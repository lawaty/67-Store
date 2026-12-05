import type { PrismaClient } from "@prisma/client"
import {
  parseProductActivityKind,
  type ProductActivityEntry,
  type ProductActivityRepository,
} from "@/catalogue"

function toEntry(row: {
  id: string
  productId: string
  kind: string
  orderId: string | null
  value: number | null
  currency: string | null
  note: string | null
  actor: string | null
  createdAt: Date
}): ProductActivityEntry | null {
  const kind = parseProductActivityKind(row.kind)
  if (kind === null) {
    return null
  }
  return {
    id: row.id,
    productId: row.productId,
    kind,
    orderId: row.orderId ?? undefined,
    value: row.value ?? undefined,
    currency: row.currency ?? undefined,
    note: row.note ?? undefined,
    actor: row.actor ?? undefined,
    createdAt: row.createdAt.toISOString(),
  }
}

export function createPrismaProductActivityRepository(db: PrismaClient): ProductActivityRepository {
  return {
    append: async (entries: readonly ProductActivityEntry[]) => {
      if (entries.length === 0) {
        return
      }
      await db.productActivity.createMany({
        data: entries.map((e) => ({
          productId: e.productId,
          kind: e.kind,
          orderId: e.orderId ?? null,
          value: e.value ?? null,
          currency: e.currency ?? null,
          note: e.note ?? null,
          actor: e.actor ?? null,
          createdAt: new Date(e.createdAt),
        })),
      })
    },
    listByProduct: async (productId: string, limit: number) => {
      const rows = await db.productActivity.findMany({
        where: { productId },
        orderBy: { createdAt: "desc" },
        take: limit,
      })
      return rows
        .map((row) => toEntry(row))
        .filter((entry): entry is ProductActivityEntry => entry !== null)
    },
  }
}
