import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const listQueueMock = vi.fn()
const isAdminRequestMock = vi.fn()

vi.mock("@/api/container", () => ({
  getModerationApi: () => ({ listQueue: (...args: unknown[]) => listQueueMock(...args) }),
}))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))

const { GET } = await import("./route")

describe("GET /api/moderation/queue", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isAdminRequestMock.mockReturnValue(true)
    listQueueMock.mockResolvedValue([{ id: "r1" }])
  })

  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await GET(new NextRequest("http://localhost/api/moderation/queue"))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(listQueueMock).not.toHaveBeenCalled()
  })

  it("returns queue for admin", async () => {
    const response = await GET(new NextRequest("http://localhost/api/moderation/queue"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual([{ id: "r1" }])
    expect(listQueueMock).toHaveBeenCalledWith()
  })
})
