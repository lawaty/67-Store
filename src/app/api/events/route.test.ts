import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()

vi.mock("@/api/auth", () => ({
  isAdminRequest: (request: Request) => isAdminRequestMock(request),
}))

const { GET } = await import("./route")

function getEvents(): Promise<Response> {
  return GET(new NextRequest("http://localhost/api/events", { method: "GET" }))
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
})

describe("GET /api/events", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await getEvents()

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns an event stream response for admins", async () => {
    const response = await getEvents()

    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toMatch(/^text\/event-stream/)
    expect(response.headers.get("x-accel-buffering")).toBe("no")

    await response.body?.cancel()
  })
})
