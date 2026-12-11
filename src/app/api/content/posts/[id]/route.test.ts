import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const getPostMock = vi.fn()

vi.mock("@/api/container", () => ({
  getContentApi: () => ({
    getPost: (...args: unknown[]) => getPostMock(...args),
  }),
}))

const { GET } = await import("./route")

beforeEach(() => {
  vi.clearAllMocks()
  getPostMock.mockResolvedValue({ id: "p1", body: "hello" })
})

describe("GET /api/content/posts/[id]", () => {
  it("returns 404 when missing", async () => {
    getPostMock.mockResolvedValue(null)
    const res = await GET(new NextRequest("http://localhost/api/content/posts/missing"), { params: Promise.resolve({ id: "missing" }) })
    expect(res.status).toBe(404)
    await expect(res.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 200 with post", async () => {
    const res = await GET(new NextRequest("http://localhost/api/content/posts/p1"), { params: Promise.resolve({ id: "p1" }) })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ id: "p1", body: "hello" })
    expect(getPostMock).toHaveBeenCalledWith("p1")
  })
})
