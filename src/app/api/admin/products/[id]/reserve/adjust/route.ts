/**
 * `POST /api/admin/products/[id]/reserve/adjust` — applies a reserve movement to a product.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { adjustProductReserve } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const body = await request.json().catch(() => null)
  if (body === null) return failure("bad_request", 400)
  const result = await adjustProductReserve(getContainer(), id, body)
  if (!result.ok) return failure(result.error, 400)
  return json({
    ok: true,
    appliedValue: result.appliedValue,
    rejectedValue: result.rejectedValue,
  })
}
