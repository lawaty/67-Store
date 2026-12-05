/**
 * `GET /api/admin/products/[id]/history` — returns tracked cost windows for a product.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readProductHistory } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const url = new URL(request.url)
  const raw = url.searchParams.get("limit")
  let limit = 200
  if (raw !== null) {
    const parsed = Number(raw)
    if (Number.isSafeInteger(parsed)) {
      limit = parsed
    } else {
      limit = 200
    }
  }
  if (limit < 1) limit = 1
  if (limit > 1000) limit = 1000
  return json(await readProductHistory(getContainer(), id, limit))
}
