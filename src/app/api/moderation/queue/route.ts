/**
 * `GET /api/moderation/queue` — returns open moderation reports for admin review.
 * Requires the admin cookie.
 */
import { getModerationApi } from "@/api/container"
import { isAdminRequest } from "@/api/auth"
import { failure, json } from "@/api/http"

export async function GET(request: Request): Promise<Response> {
  if (!isAdminRequest(request)) return failure("unauthorized", 401)
  return json(await getModerationApi().listQueue())
}
