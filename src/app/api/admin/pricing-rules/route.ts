/**
 * `GET /api/admin/pricing-rules` — returns global pricing-rules config for a game.
 * `PUT /api/admin/pricing-rules` — saves global pricing-rules config for a game.
 */
import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readPricingRulesView, savePricingRulesConfig } from "@/api/admin"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const game = new URL(request.url).searchParams.get("game") ?? "mlbb"
  if (game.trim() === "") return failure("bad_request", 400)
  return json(await readPricingRulesView(getContainer(), game))
}

export async function PUT(request: Request): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const body = await request.json().catch(() => null)
  if (body === null) return failure("bad_request", 400)
  const game = new URL(request.url).searchParams.get("game") ?? "mlbb"
  const result = await savePricingRulesConfig(getContainer(), game, body)
  return result.ok ? json({ ok: true }) : failure(result.error, 400)
}
