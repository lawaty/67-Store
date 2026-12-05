import { describe, expect, it } from "vitest"
import { emptyCart, MAX_QUANTITY, type Cart } from "@/cart/domain/cart"
import { base64urlEncode, hmacSign } from "./signed-value"
import {
  CART_COOKIE,
  CART_MAX_AGE,
  cartCookieHeader,
  clearCartCookieHeader,
  decodeCart,
  encodeCart,
  readCartCookie,
} from "./cart-cookie"

function requestWithCookie(value?: string): Request {
  const headers = new Headers()
  if (value !== undefined) {
    headers.set("cookie", `${CART_COOKIE}=${encodeURIComponent(value)}`)
  }
  return new Request("https://example.test", { headers })
}

function cart(game: string | null, items: { productId: string; quantity: number }[]): Cart {
  return Object.freeze({
    game,
    items: Object.freeze(items.map((item) => Object.freeze({ ...item }))),
  })
}

describe("cart cookie", () => {
  it("round-trips a cart", () => {
    const original = cart("game-1", [
      { productId: "p1", quantity: 2 },
      { productId: "p2", quantity: 20 },
    ])
    const token = encodeCart(original, "secret")
    expect(decodeCart(token, "secret")).toEqual(original)
  })

  it("rejects a tampered payload", () => {
    const token = encodeCart(cart("g", [{ productId: "p1", quantity: 1 }]), "secret")
    const [payload, sig] = token.split(".")
    const tampered = payload.slice(0, -1) + (payload.endsWith("a") ? "b" : "a")
    expect(decodeCart(`${tampered}.${sig}`, "secret")).toEqual(emptyCart())
  })

  it("rejects a token signed with the wrong secret", () => {
    const token = encodeCart(cart("g", [{ productId: "p1", quantity: 1 }]), "secret1")
    expect(decodeCart(token, "secret2")).toEqual(emptyCart())
  })

  it("rejects malformed JSON without throwing", () => {
    const payload = Buffer.from("not-json", "utf8").toString("base64url")
    const sig = Buffer.from("bad", "utf8").toString("base64url")
    expect(decodeCart(`${payload}.${sig}`, "secret")).toEqual(emptyCart())
    expect(decodeCart("garbage", "secret")).toEqual(emptyCart())
    expect(decodeCart("", "secret")).toEqual(emptyCart())
  })

  it("rejects an unsupported version", () => {
    const payload = base64urlEncode(JSON.stringify({ v: 2, game: "g", items: [{ p: "p1", q: 1 }] }))
    const sig = hmacSign(payload, "secret")
    expect(decodeCart(`${payload}.${sig}`, "secret")).toEqual(emptyCart())
  })

  it("drops out-of-range quantities", () => {
    const payload = base64urlEncode(
      JSON.stringify({
        v: 1,
        game: "g",
        items: [
          { p: "ok", q: 2 },
          { p: "zero", q: 0 },
          { p: "big", q: 21 },
          { p: "neg", q: -1 },
          { p: "float", q: 1.5 },
        ],
      }),
    )
    const sig = hmacSign(payload, "secret")
    expect(decodeCart(`${payload}.${sig}`, "secret")).toEqual(cart("g", [{ productId: "ok", quantity: 2 }]))
  })

  it("sums duplicate products and caps at MAX_QUANTITY", () => {
    const payload = base64urlEncode(
      JSON.stringify({
        v: 1,
        game: "g",
        items: [
          { p: "p1", q: 12 },
          { p: "p1", q: 12 },
        ],
      }),
    )
    const sig = hmacSign(payload, "secret")
    expect(decodeCart(`${payload}.${sig}`, "secret")).toEqual(
      cart("g", [{ productId: "p1", quantity: MAX_QUANTITY }]),
    )
  })

  it("returns empty cart when cookie is absent", () => {
    expect(readCartCookie(requestWithCookie(undefined), "secret")).toEqual(emptyCart())
  })

  it("returns empty cart for invalid item lists and normalizes empty game", () => {
    const payload = base64urlEncode(JSON.stringify({ v: 1, game: "  ", items: [] }))
    const sig = hmacSign(payload, "secret")
    expect(decodeCart(`${payload}.${sig}`, "secret")).toEqual(emptyCart())
  })

  it("clear header has max age 0", () => {
    const header = clearCartCookieHeader()
    expect(header).toContain(`${CART_COOKIE}=`)
    expect(header).toContain("Max-Age=0")
    expect(header).toContain("Path=/")
    expect(header).toContain("HttpOnly")
    expect(header).toContain("SameSite=Lax")
  })

  it("write header has 30 day max age and secure only in production", () => {
    const header = cartCookieHeader(cart("g", [{ productId: "p1", quantity: 1 }]), "secret")
    expect(header).toContain(`Max-Age=${CART_MAX_AGE}`)
    expect(header).toContain("Path=/")
    expect(header).toContain("HttpOnly")
    expect(header).toContain("SameSite=Lax")
    if (process.env.NODE_ENV === "production") {
      expect(header).toContain("Secure")
    } else {
      expect(header).not.toContain("Secure")
    }
  })

  it("encodes a full cart of 20 products well under 4 KB", () => {
    const items = Array.from({ length: 20 }, (_, i) => ({
      productId: `product-${i + 1}-id-123456`,
      quantity: MAX_QUANTITY,
    }))
    const token = encodeCart(cart("game-id-123456", items), "secret")
    expect(token.length).toBeLessThan(4096)
  })

  it("never throws on bad request cookie", () => {
    const req = new Request("https://example.test", { headers: { cookie: `${CART_COOKIE}=%%%` } })
    expect(readCartCookie(req, "secret")).toEqual(emptyCart())
  })
})
