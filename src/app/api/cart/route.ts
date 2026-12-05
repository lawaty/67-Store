/**
 * `GET /api/cart` — reads the current cart (guest cookie or signed-in account cart,
 * merging a guest cart on sign-in) and returns the cart DTO with the cookie rule.
 */
import type { NextRequest } from "next/server"
import { readCart } from "@/api/cart"
import { cartJsonResponse, cartRequestContext } from "./session"

export async function GET(request: NextRequest): Promise<Response> {
  const { c, session, guest, secret } = cartRequestContext(request)
  const result = await readCart(c, session, guest)
  return cartJsonResponse(result.cart, session, secret)
}
