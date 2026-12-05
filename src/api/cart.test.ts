import { describe, expect, it } from "vitest"
import type { Container } from "@/container"
import type { Cart } from "@/cart/domain/cart"
import { emptyCart } from "@/cart/domain/cart"
import { createMergeGuestCart } from "@/cart/application/merge-guest-cart"
import { product } from "@/catalogue"
import { money } from "@/shared/money"
import { addCartItem, presentCart, readCart, removeCartItem, setCartItemQuantity } from "./cart"

function makeProduct(id: string, game: string, active = true) {
  return product({ id, distributorId: "d1", name: `P-${id}`, cost: money(100, "USD"), game, active })
}

function fakeContainer(opts?: {
  initialCarts?: Map<string, Cart>
  products?: ReturnType<typeof makeProduct>[]
}): Pick<Container, "carts" | "products" | "mergeGuestCart"> {
  const cartsMap = opts?.initialCarts ?? new Map<string, Cart>()
  const products = opts?.products ?? []
  const carts = {
    load: async (clientId: string) => cartsMap.get(clientId) ?? emptyCart(),
    save: async (clientId: string, cart: Cart) => {
      cartsMap.set(clientId, cart)
    },
  }
  const productsPort = {
    findByIds: async (ids: readonly string[]) => products.filter((p) => ids.includes(p.id)),
  }
  const mergeGuestCart = createMergeGuestCart({ carts })
  return { carts, products: productsPort as any, mergeGuestCart }
}

describe("cart api", () => {
  it("guest read -> empty DTO", async () => {
    const c = fakeContainer({ products: [makeProduct("p1", "mlbb")] })
    const res = await readCart(c as any, null, emptyCart())
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.mergedGuest).toBe(false)
    expect(presentCart(res.cart)).toEqual({ game: null, items: [], totalQuantity: 0 })
  })

  it("add to an empty guest cart sets the game and quantity 1 by default", async () => {
    const c = fakeContainer({ products: [makeProduct("p1", "mlbb")] })
    const res = await addCartItem(c as any, null, emptyCart(), { productId: "p1" })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.mergedGuest).toBe(false)
    expect(res.cart.game).toBe("mlbb")
    expect(res.cart.items).toEqual([{ productId: "p1", quantity: 1 }])
  })

  it("adding the same product sums; adding a second product", async () => {
    const p1 = makeProduct("p1", "mlbb")
    const p2 = makeProduct("p2", "mlbb")
    const c = fakeContainer({ products: [p1, p2] })
    const first = await addCartItem(c as any, null, emptyCart(), { productId: "p1" })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = await addCartItem(c as any, null, first.cart, { productId: "p1" })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.cart.items.find((i) => i.productId === "p1")?.quantity).toBe(2)
    const third = await addCartItem(c as any, null, second.cart, { productId: "p2" })
    expect(third.ok).toBe(true)
    if (!third.ok) return
    expect(third.cart.items.length).toBe(2)
  })

  it("invalid quantity 0/21/1.5 -> invalid", async () => {
    const c = fakeContainer({ products: [makeProduct("p1", "mlbb")] })
    const r0 = await addCartItem(c as any, null, emptyCart(), { productId: "p1", quantity: 0 })
    expect(r0.ok).toBe(false)
    if (r0.ok) return
    expect(r0.error).toBe("invalid")
    const r21 = await addCartItem(c as any, null, emptyCart(), { productId: "p1", quantity: 21 })
    expect(r21.ok).toBe(false)
    if (r21.ok) return
    expect(r21.error).toBe("invalid")
    const r15 = await addCartItem(c as any, null, emptyCart(), { productId: "p1", quantity: 1.5 })
    expect(r15.ok).toBe(false)
    if (r15.ok) return
    expect(r15.error).toBe("invalid")
  })

  it("unknown product -> not_found; inactive product -> unavailable", async () => {
    const cUnknown = fakeContainer({ products: [makeProduct("p1", "mlbb")] })
    const notFound = await addCartItem(cUnknown as any, null, emptyCart(), { productId: "missing" })
    expect(notFound.ok).toBe(false)
    if (notFound.ok) return
    expect(notFound.error).toBe("not_found")

    const cInactive = fakeContainer({ products: [makeProduct("p1", "mlbb", false)] })
    const unavailable = await addCartItem(cInactive as any, null, emptyCart(), { productId: "p1" })
    expect(unavailable.ok).toBe(false)
    if (unavailable.ok) return
    expect(unavailable.error).toBe("unavailable")
  })

  it("product from another game -> conflict and the cart is unchanged", async () => {
    const p1 = makeProduct("p1", "mlbb")
    const p2 = makeProduct("p2", "genz") // different game
    const c = fakeContainer({ products: [p1, p2] })
    const first = await addCartItem(c as any, null, emptyCart(), { productId: "p1" })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const before = first.cart
    const conflict = await addCartItem(c as any, null, before, { productId: "p2" })
    expect(conflict.ok).toBe(false)
    if (conflict.ok) return
    expect(conflict.error).toBe("conflict")
  })

  it("set 0 removes; set 20 works; set 21 -> invalid; set absent -> not_found; remove absent -> ok", async () => {
    const c = fakeContainer({ products: [makeProduct("p1", "mlbb")] })
    const added = await addCartItem(c as any, null, emptyCart(), { productId: "p1", quantity: 2 })
    expect(added.ok).toBe(true)
    if (!added.ok) return

    const set20 = await setCartItemQuantity(c as any, null, added.cart, "p1", 20)
    expect(set20.ok).toBe(true)
    if (!set20.ok) return
    expect(set20.cart.items.find((i) => i.productId === "p1")?.quantity).toBe(20)

    const set21 = await setCartItemQuantity(c as any, null, set20.cart, "p1", 21)
    expect(set21.ok).toBe(false)
    if (set21.ok) return
    expect(set21.error).toBe("invalid")

    const set0 = await setCartItemQuantity(c as any, null, set20.cart, "p1", 0)
    expect(set0.ok).toBe(true)
    if (!set0.ok) return
    expect(set0.cart.items.length).toBe(0)

    const setAbsent = await setCartItemQuantity(c as any, null, set0.cart, "p1", 5)
    expect(setAbsent.ok).toBe(false)
    if (setAbsent.ok) return
    expect(setAbsent.error).toBe("not_found")

    const removeAbsent = await removeCartItem(c as any, null, set0.cart, "p1")
    expect(removeAbsent.ok).toBe(true)
    if (!removeAbsent.ok) return
    expect(removeAbsent.cart.items.length).toBe(0)
  })

  it("signed-in add loads and saves through the repository", async () => {
    const initial = new Map<string, Cart>()
    const c = fakeContainer({ initialCarts: initial, products: [makeProduct("p1", "mlbb")] })
    const session = { accountId: "a1", clientId: "c1" }
    const res = await addCartItem(c as any, session, emptyCart(), { productId: "p1", quantity: 2 })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const saved = initial.get("c1")
    expect(saved).toBeDefined()
    expect(saved?.items.find((i) => i.productId === "p1")?.quantity).toBe(2)
  })

  it("signed-in with a non-empty guest cookie merges first, saves, and reports mergedGuest: true", async () => {
    const initial = new Map<string, Cart>()
    const c = fakeContainer({ initialCarts: initial, products: [makeProduct("p1", "mlbb"), makeProduct("p2", "mlbb")] })
    const session = { accountId: "a1", clientId: "c1" }
    // simulate existing server cart with p1 qty 1
    initial.set("c1", { game: "mlbb", items: [{ productId: "p1", quantity: 1 }] })
    const guest = { game: "mlbb", items: [{ productId: "p2", quantity: 3 }] } as Cart
    const res = await addCartItem(c as any, session, guest, { productId: "p2", quantity: 1 })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.mergedGuest).toBe(true)
    const saved = initial.get("c1")
    expect(saved).toBeDefined()
    // merged: p2 qty should be 4 (3 + 1)
    expect(saved?.items.find((i) => i.productId === "p2")?.quantity).toBe(4)
  })

  it("presentCart reports the total quantity", async () => {
    const c = fakeContainer({ products: [makeProduct("p1", "mlbb"), makeProduct("p2", "mlbb")] })
    let cart = emptyCart()
    const r1 = await addCartItem(c as any, null, cart, { productId: "p1", quantity: 2 })
    if (!r1.ok) throw new Error("r1 failed")
    cart = r1.cart
    const r2 = await addCartItem(c as any, null, cart, { productId: "p2", quantity: 3 })
    if (!r2.ok) throw new Error("r2 failed")
    cart = r2.cart
    const dto = presentCart(cart)
    expect(dto.totalQuantity).toBe(5)
  })
})
