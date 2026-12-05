/**
 * Shared cart route context: resolves session/guest cart from the request and
 * applies the guest-cart cookie rule to responses (signed in clears it, guests
 * persist or clear when empty).
 */
import { readEnv } from "@/env"
import { sessionFromRequest, type RequestSession } from "@/api/auth"
import { getContainer } from "@/api/container"
import { json } from "@/api/http"
import { presentCart } from "@/api/cart"
import type { Container } from "@/container"
import type { Cart } from "@/cart/domain/cart"
import { CART_COOKIE, cartCookieHeader, clearCartCookieHeader, readCartCookie } from "@/shared/cart-cookie"

export type CartRequestContext = {
  readonly c: Container
  readonly session: RequestSession | null
  readonly guest: Cart
  readonly secret: string
}

export function cartRequestContext(request: Request): CartRequestContext {
  const env = readEnv(process.env as Record<string, string | undefined>)
  const secret = env.authSecret
  return {
    c: getContainer(),
    session: sessionFromRequest(request),
    guest: readCartCookie(request, secret),
    secret,
  }
}

function cartSetCookie(session: RequestSession | null, cart: Cart, secret: string): string {
  if (session !== null) return clearCartCookieHeader()
  if (cart.items.length === 0) return clearCartCookieHeader()
  return cartCookieHeader(cart, secret)
}

export function cartJsonResponse(cart: Cart, session: RequestSession | null, secret: string): Response {
  const response = json(presentCart(cart))
  response.headers.append("Set-Cookie", cartSetCookie(session, cart, secret))
  return response
}

export { CART_COOKIE }
