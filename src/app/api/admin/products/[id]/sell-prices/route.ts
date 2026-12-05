/**
 * `GET /api/admin/products/[id]/sell-prices` — returns confirmed per-level sell prices.
 * `PUT /api/admin/products/[id]/sell-prices` — replaces confirmed sell prices.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readProductSellPrices, saveProductSellPrices } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const view = await readProductSellPrices(getContainer(), id)
  if (view === null) return failure("not_found", 404)
  return json(view)
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const body = await request.json().catch(() => null)
  if (body === null) return failure("bad_request", 400)
  const result = await saveProductSellPrices(getContainer(), id, body)
  if (result.ok) return json({ ok: true })
  if (result.error === "not_found") return failure("not_found", 404)
  return failure(result.error, 400)
}
