/**
 * `POST /api/admin/orders/[id]/action` — applies an admin order action; requires the admin cookie.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { orderAction } from "@/api/admin"
import { failure, json } from "@/api/http"

const ACTIONS = new Set(["confirm-payment", "expire", "fulfil", "sync", "refund"])

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return failure("invalid", 400)
  }

  if (body === null || typeof body !== "object") return failure("invalid-action", 400)
  const record = body as Record<string, unknown>
  const action = record.action
  if (typeof action !== "string" || !ACTIONS.has(action)) {
    return failure("invalid-action", 400)
  }

  const { id } = await context.params
  const result = await orderAction(getContainer(), { orderId: id, action })
  return result.ok ? json(result) : failure(result.error, 400)
}
