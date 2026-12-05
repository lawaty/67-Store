/**
 * `GET /api/admin/products/[id]/pricing` — returns product pricing view and tiers.
 * `PUT /api/admin/products/[id]/pricing` — saves a product pricing formula.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readProductPricingView, saveProductPricingFormula } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  try {
    const view = await readProductPricingView(getContainer(), id)
    if (view === null) return failure("not_found", 404)
    return json(view)
  } catch {
    return failure("pricing_unavailable", 503)
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const body = await request.json().catch(() => null)
  if (body === null) return failure("bad_request", 400)
  const result = await saveProductPricingFormula(getContainer(), id, body)
  return result.ok ? json({ ok: true }) : failure(result.error, result.error === "not_found" ? 404 : 400)
}
