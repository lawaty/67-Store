/**
 * Prisma adapter for `CartRepository`: loads and saves a client's cart,
 * keeping the cart row and its item rows in sync within a transaction.
 */
import type { PrismaClient } from "@prisma/client"
import { emptyCart, MAX_QUANTITY, type Cart } from "@/cart/domain/cart"
import type { CartRepository } from "@/cart/ports/cart-repository"

function isValidQuantity(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_QUANTITY
}

function freezeCart(game: string | null, items: readonly { productId: string; quantity: number }[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ productId: item.productId, quantity: item.quantity }))),
  })
}

export function createPrismaCartRepository(db: PrismaClient): CartRepository {
  return {
    load: async (clientId) => {
      const row = await db.cart.findUnique({
        where: { clientId },
        include: { items: true },
      })
      if (row === null) {
        return emptyCart()
      }

      const items = row.items
        .filter((item) => typeof item.productId === "string" && item.productId.trim().length > 0 && isValidQuantity(item.quantity))
        .map((item) => ({ productId: item.productId, quantity: item.quantity }))

      if (items.length === 0) {
        return emptyCart()
      }

      const game = typeof row.game === "string" && row.game.trim().length > 0 ? row.game : null
      return freezeCart(game, items)
    },

    save: async (clientId, cart) => {
      const items = cart.items.filter(
        (item) => typeof item.productId === "string" && item.productId.trim().length > 0 && isValidQuantity(item.quantity),
      )

      await db.$transaction(async (tx) => {
        if (items.length === 0) {
          await tx.cart.deleteMany({ where: { clientId } })
          return
        }

        const game = typeof cart.game === "string" && cart.game.trim().length > 0 ? cart.game : ""
        const saved = await tx.cart.upsert({
          where: { clientId },
          create: { clientId, game },
          update: { game },
        })

        const productIds = items.map((item) => item.productId)
        await tx.cartItem.deleteMany({
          where: { cartId: saved.id, productId: { notIn: productIds } },
        })

        for (const item of items) {
          await tx.cartItem.upsert({
            where: { cartId_productId: { cartId: saved.id, productId: item.productId } },
            create: { cartId: saved.id, productId: item.productId, quantity: item.quantity },
            update: { quantity: item.quantity },
          })
        }
      })
    },
  }
}
