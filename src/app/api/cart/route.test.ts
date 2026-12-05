import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { emptyCart, type Cart } from "@/cart/domain/cart"

const getContainerMock = vi.fn()
const sessionFromRequestMock = vi.fn()
const readCartMock = vi.fn()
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
  readCart: (...args: unknown[]) => readCartMock(...args),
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

const { GET } = await import("./route")

function cart(game: string | null, items: { productId: string; quantity: number }[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ ...item }))),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  getContainerMock.mockReturnValue({ tag: "container" })
  sessionFromRequestMock.mockReturnValue(null)
  readCartCookieMock.mockReturnValue(emptyCart())
  cartCookieHeaderMock.mockReturnValue("cart=guest-token; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000")
  clearCartCookieHeaderMock.mockReturnValue("cart=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0")
})

describe("GET /api/cart", () => {
  it("returns guest cart DTO and sets the guest cookie", async () => {
    const guest = cart("mlbb", [{ productId: "p1", quantity: 2 }])
    readCartCookieMock.mockReturnValue(guest)
    readCartMock.mockResolvedValue({ ok: true, cart: guest, mergedGuest: false })

    const response = await GET(new NextRequest("http://localhost/api/cart"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      game: "mlbb",
      items: [{ productId: "p1", quantity: 2 }],
      totalQuantity: 2,
    })
    expect(readCartMock).toHaveBeenCalledWith({ tag: "container" }, null, guest)
    expect(cartCookieHeaderMock).toHaveBeenCalledWith(guest, "test-secret")
    expect(response.headers.get("set-cookie")).toContain("cart=guest-token")
  })

  it("clears the guest cookie when signed in", async () => {
    const session = { accountId: "a1", clientId: "c1" }
    const guest = cart("mlbb", [{ productId: "p1", quantity: 1 }])
    const merged = cart("mlbb", [{ productId: "p1", quantity: 1 }, { productId: "p2", quantity: 3 }])
    sessionFromRequestMock.mockReturnValue(session)
    readCartCookieMock.mockReturnValue(guest)
    readCartMock.mockResolvedValue({ ok: true, cart: merged, mergedGuest: true })

    const response = await GET(new NextRequest("http://localhost/api/cart"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      game: "mlbb",
      items: [
        { productId: "p1", quantity: 1 },
        { productId: "p2", quantity: 3 },
      ],
      totalQuantity: 4,
    })
    expect(readCartMock).toHaveBeenCalledWith({ tag: "container" }, session, guest)
    expect(clearCartCookieHeaderMock).toHaveBeenCalled()
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0")
  })
})
