import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const getPostMock = vi.fn()
const listCommentsMock = vi.fn()
const createCommentMock = vi.fn()

vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))
vi.mock("@/api/container", () => ({
  getContentApi: () => ({
    getPost: (...args: unknown[]) => getPostMock(...args),
    listComments: (...args: unknown[]) => listCommentsMock(...args),
    createComment: (...args: unknown[]) => createCommentMock(...args),
  }),
}))

const { GET, POST } = await import("./route")

function post(body: unknown): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/content/posts/p1/comments", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id: "p1" }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  getPostMock.mockResolvedValue({ id: "p1" })
  listCommentsMock.mockResolvedValue([{ id: "c1", body: "hey" }])
  createCommentMock.mockResolvedValue({ id: "c1", body: "hey" })
})

describe("GET /api/content/posts/[id]/comments", () => {
  it("returns 404 when post missing", async () => {
    getPostMock.mockResolvedValue(null)
    const res = await GET(new NextRequest("http://localhost/api/content/posts/p1/comments"), { params: Promise.resolve({ id: "p1" }) })
    expect(res.status).toBe(404)
    await expect(res.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 200 with comments", async () => {
    const res = await GET(new NextRequest("http://localhost/api/content/posts/p1/comments"), { params: Promise.resolve({ id: "p1" }) })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual([{ id: "c1", body: "hey" }])
    expect(listCommentsMock).toHaveBeenCalledWith("p1")
  })
})

describe("POST /api/content/posts/[id]/comments", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const res = await post({ body: "hey" })
    expect(res.status).toBe(401)
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns 400 for invalid body", async () => {
    const res = await post({ nope: true })
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 200 with created comment", async () => {
    const res = await post({ body: "hey" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ id: "c1", body: "hey" })
    expect(createCommentMock).toHaveBeenCalledWith("c1", { postId: "p1", body: "hey" })
  })
})
