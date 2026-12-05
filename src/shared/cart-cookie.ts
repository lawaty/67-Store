/**
 * Encodes and decodes the guest cart cookie as a signed, versioned payload.
 * The cookie carries only product ids and quantities; it never contains prices or PII.
 */
import { emptyCart, MAX_QUANTITY, type Cart } from "@/cart/domain/cart"
import { base64urlDecode, base64urlEncode, hmacSign, hmacVerify } from "@/shared/signed-value"

export const CART_COOKIE = "cart"
export const CART_MAX_AGE = 60 * 60 * 24 * 30
const CART_VERSION = 1

type CartPayload = {
  v: number
  game: string | null
  items: { p: string; q: number }[]
}

function isSecure(): boolean {
  return process.env.NODE_ENV === "production"
}

function serializeCookie(name: string, value: string, maxAge: number): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
  ]
  if (isSecure()) parts.push("Secure")
  return parts.join("; ")
}

export function encodeCart(cart: Cart, secret: string): string {
  if (!secret) {
    throw new Error("AUTH_SECRET is required")
  }
  const payload: CartPayload = {
    v: CART_VERSION,
    game: cart.game,
    items: cart.items.map((item) => ({ p: item.productId, q: item.quantity })),
  }
  const payloadB64 = base64urlEncode(JSON.stringify(payload))
  const sig = hmacSign(payloadB64, secret)
  return `${payloadB64}.${sig}`
}

export function decodeCart(token: string, secret: string): Cart {
  if (!secret) return emptyCart()

  const parts = token.split(".")
  if (parts.length !== 2) return emptyCart()
  const [payloadB64, sigB64] = parts
  if (!payloadB64 || !sigB64) return emptyCart()
  if (!hmacVerify(payloadB64, sigB64, secret)) return emptyCart()

  const payloadBuf = base64urlDecode(payloadB64)
  if (!payloadBuf) return emptyCart()

  let payload: unknown
  try {
    payload = JSON.parse(payloadBuf.toString("utf8"))
  } catch {
    return emptyCart()
  }

  if (!payload || typeof payload !== "object") return emptyCart()
  const record = payload as Record<string, unknown>
  if (record.v !== CART_VERSION) return emptyCart()
  if (record.game !== null && typeof record.game !== "string") return emptyCart()
  if (!Array.isArray(record.items)) return emptyCart()

  const game = typeof record.game === "string" && record.game.trim().length > 0 ? record.game.trim() : null

  const quantities = new Map<string, number>()
  for (const raw of record.items) {
    if (!raw || typeof raw !== "object") continue
    const item = raw as Record<string, unknown>
    if (typeof item.p !== "string") continue
    const productId = item.p.trim()
    if (productId.length === 0) continue
    if (typeof item.q !== "number" || !Number.isInteger(item.q)) continue
    if (item.q < 1 || item.q > MAX_QUANTITY) continue
    const current = quantities.get(productId) ?? 0
    quantities.set(productId, Math.min(MAX_QUANTITY, current + item.q))
  }

  const items = Array.from(quantities.entries()).map(([productId, quantity]) =>
    Object.freeze({ productId, quantity }),
  )
  if (items.length === 0) return emptyCart()

  return Object.freeze({ game, items: Object.freeze(items) })
}

function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {}
  const cookies: Record<string, string> = {}
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const idx = trimmed.indexOf("=")
    if (idx === -1) continue
    const name = trimmed.slice(0, idx)
    const value = trimmed.slice(idx + 1)
    if (!name) continue
    try {
      cookies[name] = decodeURIComponent(value)
    } catch {
      cookies[name] = value
    }
  }
  return cookies
}

export function readCartCookie(request: Request, secret: string): Cart {
  try {
    const cookies = parseCookieHeader(request.headers.get("cookie"))
    const token = cookies[CART_COOKIE]
    if (!token) return emptyCart()
    return decodeCart(token, secret)
  } catch {
    return emptyCart()
  }
}

export function cartCookieHeader(cart: Cart, secret: string, maxAgeSeconds: number = CART_MAX_AGE): string {
  return serializeCookie(CART_COOKIE, encodeCart(cart, secret), maxAgeSeconds)
}

export function clearCartCookieHeader(): string {
  return serializeCookie(CART_COOKIE, "", 0)
}
