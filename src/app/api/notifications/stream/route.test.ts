import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const subscribeMock = vi.fn()

vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

vi.mock("@/api/container", () => ({
  getNotificationsApi: () => ({
    subscribe: (...args: unknown[]) => subscribeMock(...args),
  }),
}))

const { GET } = await import("./route")

function getStream(): Promise<Response> {
  return GET(new NextRequest("http://localhost/api/notifications/stream"))
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  subscribeMock.mockReturnValue(() => {})
})

describe("GET /api/notifications/stream", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)

    const response = await getStream()

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(subscribeMock).not.toHaveBeenCalled()
  })

  it("returns an authenticated SSE stream with correct headers and subscribes the client", async () => {
    const response = await getStream()

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Type")).toBe("text/event-stream; charset=utf-8")
    expect(response.headers.get("Cache-Control")).toBe("no-cache, no-transform")
    expect(response.headers.get("Connection")).toBe("keep-alive")
    expect(response.headers.get("X-Accel-Buffering")).toBe("no")
    expect(subscribeMock).toHaveBeenCalledTimes(1)
    expect(subscribeMock).toHaveBeenCalledWith("c1", expect.any(Function))

    // Close the stream to avoid leaking the interval in the test process.
    await response.body?.cancel()
  })
})
