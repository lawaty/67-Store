import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const createPostMock = vi.fn()

vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))
vi.mock("@/api/container", () => ({
  getContentApi: () => ({
    createPost: (...args: unknown[]) => createPostMock(...args),
  }),
}))

const { POST } = await import("./route")

function post(body: unknown): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/content/posts", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  createPostMock.mockResolvedValue({ id: "p1", body: "hello" })
})

describe("POST /api/content/posts", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const res = await post({ body: "hi" })
    expect(res.status).toBe(401)
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" })
    expect(createPostMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid body", async () => {
    const res = await post({ nope: true })
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
    expect(createPostMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid mediaUrl type", async () => {
    const res = await post({ body: "hi", mediaUrl: 123 })
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 200 with created post", async () => {
    const res = await post({ body: "hello", mediaUrl: "https://img" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ id: "p1", body: "hello" })
    expect(createPostMock).toHaveBeenCalledWith("c1", { body: "hello", mediaUrl: "https://img" })
  })
})
