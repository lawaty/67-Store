import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const listAuthorPostsMock = vi.fn()

vi.mock("@/api/container", () => ({
  getContentApi: () => ({
    listAuthorPosts: (...args: unknown[]) => listAuthorPostsMock(...args),
  }),
}))

const { GET } = await import("./route")

beforeEach(() => {
  vi.clearAllMocks()
  listAuthorPostsMock.mockResolvedValue({
    posts: [
      {
        id: "p1",
        author: { handle: "alice", displayName: "Alice" },
        body: "hello",
        mediaUrl: null,
        createdAt: "2026-01-01T00:00:00.000Z",
        editedAt: null,
      },
    ],
  })
})

describe("GET /api/profiles/[handle]/posts", () => {
  it("returns 200 with author wall and awaits params", async () => {
    let resolved = false
    const params = Promise.resolve({ handle: "alice" }).then((value) => {
      resolved = true
      return value
    })

    const response = await GET(new NextRequest("http://localhost/api/profiles/alice/posts?limit=10"), { params })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      posts: [
        {
          id: "p1",
          author: { handle: "alice", displayName: "Alice" },
          body: "hello",
          mediaUrl: null,
          createdAt: "2026-01-01T00:00:00.000Z",
          editedAt: null,
        },
      ],
    })
    expect(resolved).toBe(true)
    expect(listAuthorPostsMock).toHaveBeenCalledWith("alice", 10)
  })

  it("returns 404 for unknown/hidden author", async () => {
    listAuthorPostsMock.mockResolvedValue(null)

    const response = await GET(new NextRequest("http://localhost/api/profiles/missing/posts"), {
      params: Promise.resolve({ handle: "missing" }),
    })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 400 for invalid limit", async () => {
    const response = await GET(new NextRequest("http://localhost/api/profiles/alice/posts?limit=0"), {
      params: Promise.resolve({ handle: "alice" }),
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(listAuthorPostsMock).not.toHaveBeenCalled()
  })
})
