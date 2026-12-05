/**
 * `POST /api/admin/products/sell-prices/price-all` — prices every product/level at the recommended split.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { priceAllProducts } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function POST(request: Request): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  try {
    return json(await priceAllProducts(getContainer()))
  } catch (error) {
    return failure(error instanceof Error ? error.message : "priced-all", 500)
  }
}
