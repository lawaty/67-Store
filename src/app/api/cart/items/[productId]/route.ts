/**
 * `PATCH/DELETE /api/cart/items/[productId]` — sets quantity (0 removes) or
 * removes a cart line, returning the updated cart DTO with the cookie rule.
 */
import type { NextRequest } from "next/server"
import { removeCartItem, setCartItemQuantity } from "@/api/cart"
import { failure } from "@/api/http"
import { cartJsonResponse, cartRequestContext } from "../../session"

const STATUS_BY_ERROR: Record<"invalid" | "not_found" | "unavailable" | "conflict", number> = {
  invalid: 400,
  not_found: 404,
  unavailable: 409,
  conflict: 409,
}

type RouteContext = { params: Promise<{ productId: string }> }

async function decodeProductId(context: RouteContext): Promise<string> {
  const { productId } = await context.params
  return decodeURIComponent(productId)
}

export async function PATCH(request: NextRequest, context: RouteContext): Promise<Response> {
  const body = (await request.json().catch(() => null)) as unknown
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return failure("invalid", 400)
  }

  const raw = body as Record<string, unknown>
  if (!("quantity" in raw) || typeof raw.quantity !== "number") return failure("invalid", 400)

  const productId = await decodeProductId(context)
  const { c, session, guest, secret } = cartRequestContext(request)
  const result = await setCartItemQuantity(c, session, guest, productId, raw.quantity)
  if (!result.ok) return failure(result.error, STATUS_BY_ERROR[result.error])
  return cartJsonResponse(result.cart, session, secret)
}

export async function DELETE(request: NextRequest, context: RouteContext): Promise<Response> {
  const productId = await decodeProductId(context)
  const { c, session, guest, secret } = cartRequestContext(request)
  const result = await removeCartItem(c, session, guest, productId)
  if (!result.ok) return failure(result.error, STATUS_BY_ERROR[result.error])
  return cartJsonResponse(result.cart, session, secret)
}
