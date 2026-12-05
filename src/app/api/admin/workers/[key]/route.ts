/**
 * `GET/PATCH /api/admin/workers/[key]` — reads worker detail or saves worker
 * settings (and linked tracking series) for admins.
 */

import { getContainer } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { readWorker, saveWorkerSettings } from "@/api/admin"
import { failure, json } from "@/api/http"

type Context = { params: Promise<{ key: string }> }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export async function GET(request: Request, context: Context): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { key } = await context.params
  try {
    return json(await readWorker(getContainer(), key))
  } catch (error) {
    if (error instanceof Error && error.message === "unknown_worker") return failure("not_found", 404)
    return failure("bad_request", 400)
  }
}

export async function PATCH(request: Request, context: Context): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  const { key } = await context.params
  const body = (await request.json().catch(() => null)) as unknown
  if (!isRecord(body)) return failure("bad_request", 400)
  if (typeof body.intervalSeconds !== "number" || typeof body.enabled !== "boolean") {
    return failure("bad_request", 400)
  }
  if (body.windowSeconds !== undefined && typeof body.windowSeconds !== "number") return failure("bad_request", 400)
  if (body.retentionSeconds !== undefined && typeof body.retentionSeconds !== "number") return failure("bad_request", 400)

  try {
    const updated = await saveWorkerSettings(getContainer(), key, {
      intervalSeconds: body.intervalSeconds,
      enabled: body.enabled,
      ...(body.windowSeconds !== undefined ? { windowSeconds: body.windowSeconds } : {}),
      ...(body.retentionSeconds !== undefined ? { retentionSeconds: body.retentionSeconds } : {}),
    })
    return json(updated)
  } catch (error) {
    if (error instanceof Error && error.message === "unknown_worker") return failure("not_found", 404)
    return failure("bad_request", 400)
  }
}
