/**
 * `POST /api/admin/orders/manual` — creates a manual order; requires the admin cookie.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { createManualOrder } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function POST(request: Request): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return failure("invalid", 400)
  }

  if (body === null || typeof body !== "object") return failure("invalid", 400)
  const record = body as Record<string, unknown>

  const clientId = typeof record.clientId === "string" && record.clientId !== "" ? record.clientId : null
  const productId = typeof record.productId === "string" && record.productId !== "" ? record.productId : null
  const userId = typeof record.userId === "string" && record.userId !== "" ? record.userId : null
  const serverId = typeof record.serverId === "string" && record.serverId !== "" ? record.serverId : null

  if (clientId === null || productId === null || userId === null || serverId === null) {
    return failure("invalid", 400)
  }

  const payload: { clientId: string; productId: string; userId: string; serverId: string; playerName?: string } = {
    clientId,
    productId,
    userId,
    serverId,
  }
  if (typeof record.playerName === "string") {
    payload.playerName = record.playerName
  }

  const result = await createManualOrder(getContainer(), payload)
  return result.ok ? json(result) : failure(result.error, 400)
}
