/**
 * `GET/PATCH /api/account` — reads or updates the authenticated account's
 * identity; requires an account session cookie.
 */
import { getContainer } from "@/api/container"
import { sessionFromRequest } from "@/api/auth"
import { readAccount, updateAccountIdentity, type UpdateAccountInput } from "@/api/account"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const account = await readAccount(getContainer(), session)
  return account === null ? failure("not_found", 404) : json(account)
}

export async function PATCH(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  const body = (await request.json().catch(() => null)) as unknown
  if (body === null || typeof body !== "object" || Array.isArray(body)) return failure("invalid", 400)

  const raw = body as Record<string, unknown>
  let username: string | undefined
  let avatar: string | null | undefined
  if ("username" in raw) {
    if (typeof raw.username !== "string") return failure("invalid", 400)
    username = raw.username
  }
  if ("avatar" in raw) {
    if (!(typeof raw.avatar === "string" || raw.avatar === null)) return failure("invalid", 400)
    avatar = raw.avatar
  }
  const input: UpdateAccountInput = {
    ...(username !== undefined ? { username } : {}),
    ...(avatar !== undefined ? { avatar } : {}),
  }

  try {
    const identity = await updateAccountIdentity(getContainer(), session, input)
    return identity === null ? failure("not_found", 404) : json({ ok: true, identity })
  } catch (error) {
    if (error instanceof Error && error.name === "AccountError") {
      if (error.message === "invalid_username" || error.message === "username_taken" || error.message === "invalid_avatar") {
        return failure(error.message, 400)
      }
    }
    throw error
  }
}
