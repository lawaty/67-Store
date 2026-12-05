/**
 * Merges a guest cookie cart into the signed-in client's persisted cart.
 * The account cart wins on game conflict; an empty guest leaves the account cart untouched.
 */
import { mergeCarts, type Cart } from "@/cart/domain/cart"
import type { CartRepository } from "@/cart/ports/cart-repository"

export function createMergeGuestCart(deps: { carts: CartRepository }) {
  return async (clientId: string, guest: Cart): Promise<Cart> => {
    const account = await deps.carts.load(clientId)
    if (guest.items.length === 0) {
      return account
    }

    const merged = mergeCarts(guest, account)
    if (merged !== account) {
      await deps.carts.save(clientId, merged)
    }
    return merged
  }
}
