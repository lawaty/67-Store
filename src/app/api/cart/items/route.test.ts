import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { emptyCart, type Cart } from "@/cart/domain/cart"

const getContainerMock = vi.fn()
const sessionFromRequestMock = vi.fn()
const addCartItemMock = vi.fn()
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
  addCartItem: (...args: unknown[]) => addCartItemMock(...args),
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

const { POST } = await import("./route")

function cart(game: string | null, items: { productId: string; quantity: number }[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ ...item }))),
  })
}

function post(body: unknown): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/cart/items", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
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

describe("POST /api/cart/items", () => {
  it("adds an item and returns the cart DTO", async () => {
    const next = cart("mlbb", [{ productId: "p1", quantity: 1 }])
    addCartItemMock.mockResolvedValue({ ok: true, cart: next, mergedGuest: false })

    const response = await post({ productId: "p1" })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      game: "mlbb",
      items: [{ productId: "p1", quantity: 1 }],
      totalQuantity: 1,
    })
    expect(addCartItemMock).toHaveBeenCalledWith({ tag: "container" }, null, emptyCart(), { productId: "p1" })
    expect(response.headers.get("set-cookie")).toContain("cart=guest-token")
  })

  it("returns 400 for invalid body", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/cart/items", {
        method: "POST",
        body: "{not-json",
        headers: { "content-type": "application/json" },
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(addCartItemMock).not.toHaveBeenCalled()
  })

  it("returns 404 for unknown product", async () => {
    addCartItemMock.mockResolvedValue({ ok: false, error: "not_found" })

    const response = await post({ productId: "missing" })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 409 for conflict", async () => {
    addCartItemMock.mockResolvedValue({ ok: false, error: "conflict" })

    const response = await post({ productId: "p1", quantity: 1 })

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({ error: "conflict" })
  })
})
