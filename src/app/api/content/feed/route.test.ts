import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const listFeedMock = vi.fn()

vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))
vi.mock("@/api/container", () => ({
  getContentApi: () => ({
    listFeed: (...args: unknown[]) => listFeedMock(...args),
  }),
}))

const { GET } = await import("./route")

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  listFeedMock.mockResolvedValue({ posts: [{ id: "p1" }] })
})

describe("GET /api/content/feed", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const res = await GET(new NextRequest("http://localhost/api/content/feed?scope=all"))
    expect(res.status).toBe(401)
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns 400 for invalid scope", async () => {
    const res = await GET(new NextRequest("http://localhost/api/content/feed?scope=bad"))
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
    expect(listFeedMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid limit", async () => {
    const res = await GET(new NextRequest("http://localhost/api/content/feed?scope=all&limit=0"))
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 200 with feed", async () => {
    const res = await GET(new NextRequest("http://localhost/api/content/feed?scope=following&limit=10"))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ posts: [{ id: "p1" }] })
    expect(listFeedMock).toHaveBeenCalledWith("c1", "following", 10)
  })
})
