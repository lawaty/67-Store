import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const addReactionMock = vi.fn()
const removeReactionMock = vi.fn()

vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))
vi.mock("@/api/container", () => ({
  getContentApi: () => ({
    addReaction: (...args: unknown[]) => addReactionMock(...args),
    removeReaction: (...args: unknown[]) => removeReactionMock(...args),
  }),
}))

const { POST, DELETE } = await import("./route")

function post(body?: unknown): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/content/comments/c1/reactions", {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? undefined : { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id: "c1" }) },
  )
}

function del(body?: unknown): Promise<Response> {
  return DELETE(
    new NextRequest("http://localhost/api/content/comments/c1/reactions", {
      method: "DELETE",
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined ? undefined : { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id: "c1" }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  addReactionMock.mockResolvedValue({ id: "r1", commentId: "c1" })
  removeReactionMock.mockResolvedValue(undefined)
})

describe("POST /api/content/comments/[id]/reactions", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const res = await post()
    expect(res.status).toBe(401)
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns 400 for invalid body", async () => {
    const res = await post({ kind: 123 })
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 200 and adds reaction", async () => {
    const res = await post({ kind: "like" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ id: "r1", commentId: "c1" })
    expect(addReactionMock).toHaveBeenCalledWith("c1", { commentId: "c1", kind: "like" })
  })
})

describe("DELETE /api/content/comments/[id]/reactions", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const res = await del()
    expect(res.status).toBe(401)
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns 200 and removes reaction", async () => {
    const res = await del()
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({})
    expect(removeReactionMock).toHaveBeenCalledWith("c1", { commentId: "c1" })
  })
})
