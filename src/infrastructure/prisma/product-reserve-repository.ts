import { Prisma, type PrismaClient } from "@prisma/client"
import {
  DuplicateProductReserveMovementError,
  productReserveMovement,
  type ProductReserveBucket,
  type ProductReserveMovement,
  type ProductReserveMovementKind,
  type ProductReserveRepository,
} from "@/treasury"

function assertPositiveSafeInteger(n: number): void {
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new RangeError()
  }
}

function toBucket(row: {
  productId: string
  ceilingValue: number | null
  currency: string
  createdAt: Date
  updatedAt: Date
}): ProductReserveBucket {
  return {
    productId: row.productId,
    ceilingValue: row.ceilingValue,
    currency: row.currency,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function toMovement(row: {
  id: string
  productId: string
  orderId: string | null
  kind: string
  value: number
  currency: string
  note: string | null
  actor: string | null
  createdAt: Date
}): ProductReserveMovement {
  return productReserveMovement({
    id: row.id,
    productId: row.productId,
    orderId: row.orderId,
    kind: row.kind as ProductReserveMovementKind,
    value: row.value,
    currency: row.currency,
    note: row.note,
    actor: row.actor,
    createdAt: row.createdAt.toISOString(),
  })
}

function balanceFromGroups(groups: readonly { kind: string; _sum: { value: number | null } }[]): number {
  let balance = 0
  for (const group of groups) {
    const value = group._sum.value ?? 0
    if (group.kind === "RESERVE_IN") {
      balance += value
    } else if (group.kind === "RESERVE_RELEASE") {
      balance -= value
    }
  }
  return balance
}

export function createPrismaProductReserveRepository(db: PrismaClient): ProductReserveRepository {
  return {
    getBucket: async (productId) => {
      const row = await db.productReserveBucket.findUnique({ where: { productId } })
      if (row === null) {
        return null
      }
      return toBucket(row)
    },
    upsertBucket: async (input) => {
      const row = await db.productReserveBucket.upsert({
        where: { productId: input.productId },
        create: {
          productId: input.productId,
          currency: input.currency,
          ceilingValue: input.ceilingValue ?? null,
        },
        update: {
          ...(Object.prototype.hasOwnProperty.call(input, "ceilingValue")
            ? { ceilingValue: input.ceilingValue ?? null }
            : {}),
        },
      })
      return toBucket(row)
    },
    setCeiling: async (productId, ceilingValue) => {
      await db.productReserveBucket.update({
        where: { productId },
        data: { ceilingValue },
      })
    },
    listBuckets: async () => {
      const rows = await db.productReserveBucket.findMany({
        orderBy: { updatedAt: "desc" },
      })
      return rows.map((row) => toBucket(row))
    },
    balance: async (productId) => {
      const groups = await db.productReserveMovement.groupBy({
        by: ["kind"],
        where: { productId, kind: { in: ["RESERVE_IN", "RESERVE_RELEASE"] } },
        _sum: { value: true },
      })
      return balanceFromGroups(groups)
    },
    totalBalance: async () => {
      const groups = await db.productReserveMovement.groupBy({
        by: ["productId", "kind"],
        where: { kind: { in: ["RESERVE_IN", "RESERVE_RELEASE"] } },
        _sum: { value: true },
      })
      const byProduct = new Map<string, { kind: string; _sum: { value: number | null } }[]>()
      for (const group of groups) {
        const list = byProduct.get(group.productId)
        if (list) {
          list.push(group)
        } else {
          byProduct.set(group.productId, [group])
        }
      }
      let total = 0
      for (const productGroups of byProduct.values()) {
        total += balanceFromGroups(productGroups)
      }
      return total
    },
    overflowTotal: async (productId) => {
      const result = await db.productReserveMovement.aggregate({
        where: { productId, kind: "PROFIT_OVERFLOW" },
        _sum: { value: true },
      })
      return result._sum.value ?? 0
    },
    appendMovement: async (movement) => {
      try {
        await db.productReserveMovement.create({
          data: {
            id: movement.id,
            productId: movement.productId,
            orderId: movement.orderId,
            kind: movement.kind,
            value: movement.value,
            currency: movement.currency,
            note: movement.note,
            actor: movement.actor,
            createdAt: new Date(movement.createdAt),
          },
        })
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new DuplicateProductReserveMovementError()
        }
        throw error
      }
    },
    findMovement: async (orderId, kind) => {
      const row = await db.productReserveMovement.findUnique({
        where: { orderId_kind: { orderId, kind } },
      })
      if (row === null) {
        return null
      }
      return toMovement(row)
    },
    listMovements: async (productId, limit) => {
      assertPositiveSafeInteger(limit)
      const rows = await db.productReserveMovement.findMany({
        where: { productId },
        orderBy: { createdAt: "desc" },
        take: limit,
      })
      return rows.map((row) => toMovement(row))
    },
    listRecent: async (limit) => {
      assertPositiveSafeInteger(limit)
      const rows = await db.productReserveMovement.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
      })
      return rows.map((row) => toMovement(row))
    },
  }
}
