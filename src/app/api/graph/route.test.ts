import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { UnknownProfileError, BlockedRelationshipError } from "@/api/graph"

const getGraphApiMock = vi.fn()
const sessionFromRequestMock = vi.fn()

vi.mock("@/api/container", () => ({
  getGraphApi: () => getGraphApiMock(),
}))
vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

const { POST: followPOST } = await import("./follow/route")
const { POST: unfollowPOST } = await import("./unfollow/route")
const { POST: blockPOST } = await import("./block/route")
const { POST: unblockPOST } = await import("./unblock/route")
const { POST: mutePOST } = await import("./mute/route")
const { POST: unmutePOST } = await import("./unmute/route")
const { GET: followersGET } = await import("./followers/route")
const { GET: followingGET } = await import("./following/route")

function post(handler: (r: Request) => Promise<Response>, body: unknown): Promise<Response> {
  return handler(new NextRequest("http://localhost/api/graph/x", { method: "POST", body: JSON.stringify(body) }))
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c-actor" })
})

describe("POST /api/graph/* auth and validation", () => {
  it("returns 401 when unauthenticated", async () => {
    sessionFromRequestMock.mockReturnValue(null)
    const res = await post(followPOST, { targetHandle: "bob" })
    expect(res.status).toBe(401)
    await expect(res.json()).resolves.toEqual({ error: "unauthorized" })
    expect(getGraphApiMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid body", async () => {
    getGraphApiMock.mockReturnValue({ follow: vi.fn() })
    const res = await post(followPOST, { nope: true })
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 400 for non-string targetHandle", async () => {
    getGraphApiMock.mockReturnValue({ follow: vi.fn() })
    const res = await post(followPOST, { targetHandle: 123 })
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })
})

describe("POST /api/graph/follow", () => {
  it("returns 200 with created result", async () => {
    const follow = vi.fn().mockResolvedValue({ created: true })
    getGraphApiMock.mockReturnValue({ follow })

    const res = await post(followPOST, { targetHandle: "bob" })

    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({ created: true })
    expect(follow).toHaveBeenCalledWith("c-actor", "bob")
  })

  it("returns 404 for unknown profile", async () => {
    const follow = vi.fn().mockRejectedValue(new UnknownProfileError("bob"))
    getGraphApiMock.mockReturnValue({ follow })

    const res = await post(followPOST, { targetHandle: "bob" })

    expect(res.status).toBe(404)
    await expect(res.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 409 for blocked relationship", async () => {
    const follow = vi.fn().mockRejectedValue(new BlockedRelationshipError())
    getGraphApiMock.mockReturnValue({ follow })

    const res = await post(followPOST, { targetHandle: "bob" })

    expect(res.status).toBe(409)
    await expect(res.json()).resolves.toEqual({ error: "blocked" })
  })
})

describe("POST /api/graph/unfollow|block|unblock|mute|unmute", () => {
  it("unfollow returns 200 {}", async () => {
    const unfollow = vi.fn().mockResolvedValue({})
    getGraphApiMock.mockReturnValue({ unfollow })
    const res = await post(unfollowPOST, { targetHandle: "bob" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({})
    expect(unfollow).toHaveBeenCalledWith("c-actor", "bob")
  })

  it("block returns 200 {}", async () => {
    const block = vi.fn().mockResolvedValue({})
    getGraphApiMock.mockReturnValue({ block })
    const res = await post(blockPOST, { targetHandle: "bob" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({})
  })

  it("unblock returns 200 {}", async () => {
    const unblock = vi.fn().mockResolvedValue({})
    getGraphApiMock.mockReturnValue({ unblock })
    const res = await post(unblockPOST, { targetHandle: "bob" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({})
  })

  it("mute returns 200 {}", async () => {
    const mute = vi.fn().mockResolvedValue({})
    getGraphApiMock.mockReturnValue({ mute })
    const res = await post(mutePOST, { targetHandle: "bob" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({})
  })

  it("unmute returns 200 {}", async () => {
    const unmute = vi.fn().mockResolvedValue({})
    getGraphApiMock.mockReturnValue({ unmute })
    const res = await post(unmutePOST, { targetHandle: "bob" })
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual({})
  })

  it("unfollow returns 404 for unknown profile", async () => {
    const unfollow = vi.fn().mockRejectedValue(new UnknownProfileError("bob"))
    getGraphApiMock.mockReturnValue({ unfollow })
    const res = await post(unfollowPOST, { targetHandle: "bob" })
    expect(res.status).toBe(404)
    await expect(res.json()).resolves.toEqual({ error: "not_found" })
  })
})

describe("GET /api/graph/followers", () => {
  it("returns 400 when handle missing", async () => {
    getGraphApiMock.mockReturnValue({ followers: vi.fn() })
    const res = await followersGET(new NextRequest("http://localhost/api/graph/followers"))
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 404 for unknown profile", async () => {
    const followers = vi.fn().mockRejectedValue(new UnknownProfileError("nope"))
    getGraphApiMock.mockReturnValue({ followers })
    const res = await followersGET(new NextRequest("http://localhost/api/graph/followers?handle=nope"))
    expect(res.status).toBe(404)
    await expect(res.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 200 list", async () => {
    const followers = vi.fn().mockResolvedValue([{ handle: "alice", displayName: "Alice" }])
    getGraphApiMock.mockReturnValue({ followers })
    const res = await followersGET(new NextRequest("http://localhost/api/graph/followers?handle=bob"))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual([{ handle: "alice", displayName: "Alice" }])
    expect(followers).toHaveBeenCalledWith("bob")
  })
})

describe("GET /api/graph/following", () => {
  it("returns 400 when handle missing", async () => {
    getGraphApiMock.mockReturnValue({ following: vi.fn() })
    const res = await followingGET(new NextRequest("http://localhost/api/graph/following"))
    expect(res.status).toBe(400)
    await expect(res.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 404 for unknown profile", async () => {
    const following = vi.fn().mockRejectedValue(new UnknownProfileError("nope"))
    getGraphApiMock.mockReturnValue({ following })
    const res = await followingGET(new NextRequest("http://localhost/api/graph/following?handle=nope"))
    expect(res.status).toBe(404)
    await expect(res.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 200 list", async () => {
    const following = vi.fn().mockResolvedValue([{ handle: "alice", displayName: "Alice" }])
    getGraphApiMock.mockReturnValue({ following })
    const res = await followingGET(new NextRequest("http://localhost/api/graph/following?handle=bob"))
    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual([{ handle: "alice", displayName: "Alice" }])
    expect(following).toHaveBeenCalledWith("bob")
  })
})
