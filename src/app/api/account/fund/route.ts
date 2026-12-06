/**
 * `GET/POST /api/account/fund` — quotes or starts a wallet funding for the
 * authenticated account session.
 */
import { getContainer } from "@/api/container"
import { sessionFromRequest } from "@/api/auth"
import { quoteWalletFunding, startWalletFunding } from "@/api/wallet-funding"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const params = new URL(request.url).searchParams
  const currency = params.get("currency")
  const amountRaw = params.get("amountValue")
  const amountValue = amountRaw === null ? null : Number(amountRaw)

  const result = await quoteWalletFunding(getContainer(), { currency, amountValue })
  if (!result.ok) return failure(result.error, result.error === "not_found" ? 404 : 400)
  return json(result.quote)
}

export async function POST(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (body === null) return failure("bad_request", 400)

  const result = await startWalletFunding(getContainer(), {
    clientId: session.clientId,
    currency: body.currency,
    amountValue: body.amountValue,
  })
  if (!result.ok) return failure(result.error, result.error === "not_found" ? 404 : 400)
  return json({ ok: true, redirectUrl: result.redirectUrl })
}
