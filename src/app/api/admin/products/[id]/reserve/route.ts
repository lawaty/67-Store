/**
 * `GET /api/admin/products/[id]/reserve` — reads the product reserve view.
 * `PUT /api/admin/products/[id]/reserve` — saves the product reserve ceiling.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readProductReserveView, saveProductReserveCeiling } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const view = await readProductReserveView(getContainer(), id)
  if (view === null) return failure("not_found", 404)
  return json(view)
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const body = await request.json().catch(() => null)
  if (body === null) return failure("bad_request", 400)
  const result = await saveProductReserveCeiling(getContainer(), id, body)
  if (!result.ok) return failure(result.error, 400)
  return json({ ok: true })
}
