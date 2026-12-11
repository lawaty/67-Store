/**
 * `POST /api/graph/follow` — authenticated graph follow mutation.
 * Body: `{ targetHandle: string }`. 401 unauthenticated, 404 unknown profile, 200 on success.
 */
import { getGraphApi } from "@/api/container"
import { handleGraphMutation } from "../shared"

export async function POST(request: Request): Promise<Response> {
  return handleGraphMutation(request, (actorClientId, targetHandle) =>
    getGraphApi().follow(actorClientId, targetHandle),
  )
}
