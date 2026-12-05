/**
 * `POST /api/checkout/cart` — quotes a multi-line cart, or confirms its total
 * and starts the checkout payment. The viewer is a session account or a guest,
 * resolved the same way as the single-item checkout route.
 */

import { randomUUID } from "node:crypto"
import { sessionFromRequest } from "@/api/auth"
import {
  quoteCheckout,
  type CheckoutCartError,
  type CheckoutCartInput,
} from "@/api/checkout-cart"
import { createCheckoutFromCart } from "@/api/checkout-confirm"
import { getContainer } from "@/api/container"
import type { CheckoutMethod, CheckoutViewer } from "@/api/checkout"
import { failure, json } from "@/api/http"

const CONFLICT_ERRORS = new Set<CheckoutCartError>([
  "price",
  "unavailable",
  "coins",
  "coverage",
  "payment",
])

function statusForError(error: CheckoutCartError): number {
  return CONFLICT_ERRORS.has(error) ? 409 : 400
}

function text(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function method(value: unknown): CheckoutMethod {
  return value === "usdt" ? "usdt" : value === "coins" ? "coins" : "egp"
}

function viewerFrom(request: Request): CheckoutViewer {
  const session = sessionFromRequest(request)
  return session === null
    ? { accountId: null, clientId: null }
    : { accountId: session.accountId, clientId: session.clientId }
}

function items(value: unknown): CheckoutCartInput["items"] | null {
  if (!Array.isArray(value)) return null
  return value.map((entry) => {
    const item = (entry !== null && typeof entry === "object" ? entry : {}) as Record<string, unknown>
    return {
      productId: text(item.productId),
      quantity: typeof item.quantity === "number" ? item.quantity : Number.NaN,
    }
  })
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as unknown
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return failure("bad_request", 400)
  }

  const raw = body as Record<string, unknown>
  const cartItems = items(raw.items)
  if (cartItems === null) return failure("bad_request", 400)

  const input: CheckoutCartInput = {
    items: cartItems,
    method: method(raw.method),
    profileId: text(raw.profileId),
    userId: text(raw.userId),
    serverId: text(raw.serverId),
    promoCode: text(raw.promoCode),
    locale: text(raw.locale),
    termsAccepted: raw.termsAccepted === true,
  }

  const container = getContainer()
  const viewer = viewerFrom(request)
  const deps = { newId: randomUUID }

  if (raw.expectedTotalValue === undefined) {
    const result = await quoteCheckout(container, viewer, input, deps)
    if (!result.ok) return failure(result.error, statusForError(result.error))
    return json(result)
  }

  if (typeof raw.expectedTotalValue !== "number") return failure("bad_request", 400)

  const result = await createCheckoutFromCart(
    container,
    viewer,
    { ...input, expectedTotalValue: raw.expectedTotalValue },
    deps,
  )
  if (!result.ok) return failure(result.error, statusForError(result.error))
  return json(result, result.status === "price_changed" ? 409 : 200)
}
