/**
 * Prisma adapter for `CheckoutRepository`: loads checkouts with linked order ids
 * and saves them in one transaction while linking orders to the checkout.
 */
import type { Prisma, PrismaClient } from "@prisma/client"
import type { Checkout, CheckoutStatus } from "@/checkout/domain/checkout"
import type { CheckoutRepository } from "@/checkout/ports/checkout-repository"

function mapStatus(status: string): CheckoutStatus {
  if (status === "AWAITING_PAYMENT" || status === "PAID") {
    return status
  }
  throw new Error(`Unknown checkout status: ${status}`)
}

function toDomain(row: {
  id: string
  token: string
  clientId: string
  game: string
  currency: string
  totalValue: number
  status: string
  expiresAt: Date | null
  termsVersion: string | null
  termsAcceptedAt: Date | null
  createdAt: Date
  updatedAt: Date
  orders: Array<{ id: string; createdAt: Date }>
}): Checkout {
  if (row.termsVersion === null) {
    throw new Error(`Checkout ${row.id} is missing required field: termsVersion`)
  }
  if (row.termsAcceptedAt === null) {
    throw new Error(`Checkout ${row.id} is missing required field: termsAcceptedAt`)
  }
  if (row.expiresAt === null) {
    throw new Error(`Checkout ${row.id} is missing required field: expiresAt`)
  }

  return Object.freeze({
    id: row.id,
    token: row.token,
    clientId: row.clientId,
    game: row.game,
    currency: row.currency,
    totalValue: row.totalValue,
    status: mapStatus(row.status),
    expiresAt: row.expiresAt,
    termsVersion: row.termsVersion,
    termsAcceptedAt: row.termsAcceptedAt,
    orderIds: Object.freeze(row.orders.map((order) => order.id)),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  })
}

const checkoutInclude = {
  orders: {
    select: { id: true, createdAt: true },
    orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
  },
}

async function linkOrders(
  tx: Prisma.TransactionClient,
  checkout: Checkout,
): Promise<void> {
  const rows = await tx.order.findMany({
    where: { id: { in: [...checkout.orderIds] } },
    select: { id: true, clientId: true, checkoutId: true },
  })

  if (rows.length !== checkout.orderIds.length) {
    const found = new Set(rows.map((row) => row.id))
    const missing = checkout.orderIds.filter((id) => !found.has(id))
    throw new Error(`Missing order(s) for checkout ${checkout.id}: ${missing.join(", ")}`)
  }

  for (const row of rows) {
    if (row.clientId !== checkout.clientId) {
      throw new Error(`Order ${row.id} belongs to a different client`)
    }
    if (row.checkoutId !== null && row.checkoutId !== checkout.id) {
      throw new Error(`Order ${row.id} is already linked to a different checkout`)
    }
  }

  await tx.checkout.upsert({
    where: { id: checkout.id },
    create: {
      id: checkout.id,
      token: checkout.token,
      clientId: checkout.clientId,
      game: checkout.game,
      currency: checkout.currency,
      totalValue: checkout.totalValue,
      status: checkout.status,
      expiresAt: checkout.expiresAt,
      termsVersion: checkout.termsVersion,
      termsAcceptedAt: checkout.termsAcceptedAt,
      createdAt: checkout.createdAt,
      updatedAt: checkout.updatedAt,
    },
    update: {
      token: checkout.token,
      clientId: checkout.clientId,
      game: checkout.game,
      currency: checkout.currency,
      totalValue: checkout.totalValue,
      status: checkout.status,
      expiresAt: checkout.expiresAt,
      termsVersion: checkout.termsVersion,
      termsAcceptedAt: checkout.termsAcceptedAt,
      updatedAt: checkout.updatedAt,
    },
  })

  await tx.order.updateMany({
    where: { id: { in: [...checkout.orderIds] }, checkoutId: null },
    data: { checkoutId: checkout.id },
  })
}

export function createPrismaCheckoutRepository(
  db: PrismaClient | Prisma.TransactionClient,
  options?: { transaction?: boolean },
): CheckoutRepository {
  return {
    findById: async (id) => {
      const row = await db.checkout.findUnique({ where: { id }, include: checkoutInclude })
      if (row === null) {
        return null
      }
      return toDomain(row)
    },

    findByToken: async (token) => {
      const row = await db.checkout.findUnique({ where: { token }, include: checkoutInclude })
      if (row === null) {
        return null
      }
      return toDomain(row)
    },

    save: async (checkout) => {
      if (options?.transaction) {
        await linkOrders(db as Prisma.TransactionClient, checkout)
        return
      }
      await (db as PrismaClient).$transaction(async (tx) => {
        await linkOrders(tx, checkout)
      })
    },
  }
}
