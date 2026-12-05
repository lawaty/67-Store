/**
 * `POST /api/cart/items` — adds a product to the cart (quantity defaults to 1)
 * and returns the updated cart DTO with the cookie rule.
 */
import type { NextRequest } from "next/server"
import { addCartItem } from "@/api/cart"
import { failure } from "@/api/http"
import { cartJsonResponse, cartRequestContext } from "../session"

const STATUS_BY_ERROR: Record<"invalid" | "not_found" | "unavailable" | "conflict", number> = {
  invalid: 400,
  not_found: 404,
  unavailable: 409,
  conflict: 409,
}

export async function POST(request: NextRequest): Promise<Response> {
  const body = (await request.json().catch(() => null)) as unknown
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return failure("invalid", 400)
  }

  const raw = body as Record<string, unknown>
  if (typeof raw.productId !== "string") return failure("invalid", 400)
  if ("quantity" in raw && typeof raw.quantity !== "number") return failure("invalid", 400)
  const input: { productId: string; quantity?: number } =
    typeof raw.quantity === "number" ? { productId: raw.productId, quantity: raw.quantity } : { productId: raw.productId }

  const { c, session, guest, secret } = cartRequestContext(request)
  const result = await addCartItem(c, session, guest, input)
  if (!result.ok) return failure(result.error, STATUS_BY_ERROR[result.error])
  return cartJsonResponse(result.cart, session, secret)
}
