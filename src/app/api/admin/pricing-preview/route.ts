/**
 * `POST /api/admin/pricing-preview` — converts draft USD sell-price amounts to
 * whole-EGP using the current WAC. Returns EGP only (never the rate).
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { previewProductSellPriceEgp } from "@/api/admin"
import { failure, json } from "@/api/http"

function isAmounts(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length <= 20 &&
    value.every((n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0)
  )
}

export async function POST(request: Request): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const body = await request.json().catch(() => null)
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return failure("bad_request", 400)
  }
  const amounts = (body as Record<string, unknown>).amounts
  if (!isAmounts(amounts)) return failure("bad_request", 400)

  const result = await previewProductSellPriceEgp(getContainer(), amounts)
  if (result === null) return failure("pricing_unavailable", 503)
  return json({ egp: result })
}
