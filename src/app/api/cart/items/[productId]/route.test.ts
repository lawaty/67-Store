import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { emptyCart, type Cart } from "@/cart/domain/cart"

const getContainerMock = vi.fn()
const sessionFromRequestMock = vi.fn()
const setCartItemQuantityMock = vi.fn()
const removeCartItemMock = vi.fn()
const readCartCookieMock = vi.fn()
const cartCookieHeaderMock = vi.fn()
const clearCartCookieHeaderMock = vi.fn()

vi.mock("@/env", () => ({
  readEnv: () => ({ authSecret: "test-secret" }),
}))
vi.mock("@/api/container", () => ({
  getContainer: () => getContainerMock(),
}))
vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))
vi.mock("@/api/cart", () => ({
  setCartItemQuantity: (...args: unknown[]) => setCartItemQuantityMock(...args),
  removeCartItem: (...args: unknown[]) => removeCartItemMock(...args),
  presentCart: (cart: Cart) => ({
    game: cart.game,
    items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    totalQuantity: cart.items.reduce((sum, item) => sum + item.quantity, 0),
  }),
}))
vi.mock("@/shared/cart-cookie", () => ({
  CART_COOKIE: "cart",
  readCartCookie: (...args: unknown[]) => readCartCookieMock(...args),
  cartCookieHeader: (...args: unknown[]) => cartCookieHeaderMock(...args),
  clearCartCookieHeader: (...args: unknown[]) => clearCartCookieHeaderMock(...args),
}))

const { PATCH, DELETE } = await import("./route")

function cart(game: string | null, items: { productId: string; quantity: number }[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ ...item }))),
  })
}

function patch(productId: string, body: unknown): Promise<Response> {
  return PATCH(
    new NextRequest(`http://localhost/api/cart/items/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ productId }) },
  )
}

function del(productId: string): Promise<Response> {
  return DELETE(
    new NextRequest(`http://localhost/api/cart/items/${encodeURIComponent(productId)}`, {
      method: "DELETE",
    }),
    { params: Promise.resolve({ productId }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  getContainerMock.mockReturnValue({ tag: "container" })
  sessionFromRequestMock.mockReturnValue(null)
  readCartCookieMock.mockReturnValue(emptyCart())
  cartCookieHeaderMock.mockReturnValue("cart=guest-token; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000")
  clearCartCookieHeaderMock.mockReturnValue("cart=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
})

describe("PATCH /api/cart/items/[productId]", () => {
  it("sets quantity to 0 and returns 200", async () => {
    setCartItemQuantityMock.mockResolvedValue({ ok: true, cart: emptyCart(), mergedGuest: false })

    const response = await patch("p1", { quantity: 0 })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ game: null, items: [], totalQuantity: 0 })
    expect(setCartItemQuantityMock).toHaveBeenCalledWith({ tag: "container" }, null, emptyCart(), "p1", 0)
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0")
  })

  it("returns 400 for invalid body", async () => {
    const response = await patch("p1", { quantity: "nope" })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(setCartItemQuantityMock).not.toHaveBeenCalled()
  })
})

describe("DELETE /api/cart/items/[productId]", () => {
  it("removes an item and returns 200", async () => {
    const remaining = cart("mlbb", [{ productId: "p2", quantity: 1 }])
    removeCartItemMock.mockResolvedValue({ ok: true, cart: remaining, mergedGuest: false })

    const response = await del("p1")

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      game: "mlbb",
      items: [{ productId: "p2", quantity: 1 }],
      totalQuantity: 1,
    })
    expect(removeCartItemMock).toHaveBeenCalledWith({ tag: "container" }, null, emptyCart(), "p1")
  })
})
