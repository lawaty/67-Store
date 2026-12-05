/**
 * `GET /api/admin/products/[id]/stats` — returns aggregated order stats for a product.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readProductStats } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { id } = await context.params
  const dto = await readProductStats(getContainer(), id)
  if (dto === null) return failure("not_found", 404)
  return json(dto)
}
