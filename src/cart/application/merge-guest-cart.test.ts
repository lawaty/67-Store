import { describe, expect, it, vi } from "vitest"
import { emptyCart, type Cart } from "@/cart/domain/cart"
import type { CartRepository } from "@/cart/ports/cart-repository"
import { createMergeGuestCart } from "./merge-guest-cart"

function cart(game: string | null, items: readonly { productId: string; quantity: number }[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ ...item }))),
  })
}

function fakeCarts(account: Cart): CartRepository & { save: ReturnType<typeof vi.fn> } {
  return {
    load: vi.fn(async () => account),
    save: vi.fn(async () => {}),
  }
}

describe("createMergeGuestCart", () => {
  it("returns the account cart without saving when the guest cart is empty", async () => {
    const account = cart("mlbb", [{ productId: "p1", quantity: 2 }])
    const carts = fakeCarts(account)
    const mergeGuestCart = createMergeGuestCart({ carts })

    const result = await mergeGuestCart("c1", emptyCart())

    expect(result).toBe(account)
    expect(carts.load).toHaveBeenCalledWith("c1")
    expect(carts.save).not.toHaveBeenCalled()
  })

  it("merges a same-game guest cart into the account cart and saves", async () => {
    const account = cart("mlbb", [{ productId: "p1", quantity: 2 }])
    const guest = cart("mlbb", [
      { productId: "p1", quantity: 3 },
      { productId: "p2", quantity: 1 },
    ])
    const carts = fakeCarts(account)
    const mergeGuestCart = createMergeGuestCart({ carts })

    const result = await mergeGuestCart("c1", guest)

    expect(result).toEqual(
      cart("mlbb", [
        { productId: "p1", quantity: 5 },
        { productId: "p2", quantity: 1 },
      ]),
    )
    expect(carts.save).toHaveBeenCalledWith("c1", result)
  })

  it("keeps the account cart unchanged and does not save when games differ", async () => {
    const account = cart("mlbb", [{ productId: "p1", quantity: 2 }])
    const guest = cart("genshin", [{ productId: "g1", quantity: 1 }])
    const carts = fakeCarts(account)
    const mergeGuestCart = createMergeGuestCart({ carts })

    const result = await mergeGuestCart("c1", guest)

    expect(result).toBe(account)
    expect(carts.save).not.toHaveBeenCalled()
  })
})
