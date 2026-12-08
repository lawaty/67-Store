import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const getPublicProfileMock = vi.fn()

vi.mock("@/api/container", () => ({
  getProfilesApi: () => ({
    getPublicProfile: (...args: unknown[]) => getPublicProfileMock(...args),
  }),
}))

const { GET } = await import("./route")

beforeEach(() => {
  vi.clearAllMocks()
  getPublicProfileMock.mockResolvedValue({
    handle: "alice",
    displayName: "Alice",
    bio: "hi",
    avatarUrl: null,
    interests: ["mlbb"],
    status: "VISIBLE",
  })
})

describe("GET /api/profiles/[handle]", () => {
  it("returns 200 with public profile body and awaits params", async () => {
    let resolved = false
    const params = Promise.resolve({ handle: "alice" }).then((value) => {
      resolved = true
      return value
    })

    const response = await GET(new NextRequest("http://localhost/api/profiles/alice"), { params })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      handle: "alice",
      displayName: "Alice",
      bio: "hi",
      avatarUrl: null,
      interests: ["mlbb"],
      status: "VISIBLE",
    })
    expect(resolved).toBe(true)
    expect(getPublicProfileMock).toHaveBeenCalledWith("alice")
  })

  it("returns 404 for unknown/hidden profile", async () => {
    getPublicProfileMock.mockResolvedValue(null)

    const response = await GET(new NextRequest("http://localhost/api/profiles/missing"), {
      params: Promise.resolve({ handle: "missing" }),
    })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })
})
