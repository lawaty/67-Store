/**
 * `GET /api/notifications/stream` — authenticated SSE stream that delivers
 * newly created notifications for the current client.
 */
import { sessionFromRequest } from "@/api/auth"
import { getNotificationsApi } from "@/api/container"
import { failure } from "@/api/http"
import { toNotificationDto } from "@/api/notifications"
import type { NotificationRecord } from "@/api/notifications"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const encoder = new TextEncoder()

export async function GET(request: Request): Promise<Response> {
  const session = sessionFromRequest(request)
  if (session === null) return failure("unauthorized", 401)

  let closed = false
  let unsubscribe: (() => void) | null = null
  let heartbeat: ReturnType<typeof setInterval> | null = null
  let cleanedUp = false

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const cleanup = () => {
        if (cleanedUp) return
        cleanedUp = true
        closed = true
        if (heartbeat !== null) {
          clearInterval(heartbeat)
          heartbeat = null
        }
        if (unsubscribe !== null) {
          unsubscribe()
          unsubscribe = null
        }
      }

      const enqueue = (chunk: string) => {
        if (closed) return
        try {
          controller.enqueue(encoder.encode(chunk))
        } catch {
          closed = true
        }
      }

      request.signal.addEventListener("abort", cleanup, { once: true })

      enqueue("retry: 3000\n\n")
      enqueue("event: ready\ndata: {}\n\n")

      unsubscribe = getNotificationsApi().subscribe(
        session.clientId,
        (notification: NotificationRecord) => {
          enqueue(`event: notification\ndata: ${JSON.stringify(toNotificationDto(notification))}\n\n`)
        },
      )

      heartbeat = setInterval(() => {
        enqueue(": keep-alive\n\n")
      }, 20_000)
    },
    cancel() {
      if (cleanedUp) return
      cleanedUp = true
      closed = true
      if (heartbeat !== null) {
        clearInterval(heartbeat)
        heartbeat = null
      }
      if (unsubscribe !== null) {
        unsubscribe()
        unsubscribe = null
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}
