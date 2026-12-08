import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const sessionFromRequestMock = vi.fn()
const getMyProfileMock = vi.fn()
const findAccountByIdMock = vi.fn()

vi.mock("@/api/container", () => ({
  getContainer: () => ({
    accounts: { findById: (...args: unknown[]) => findAccountByIdMock(...args) },
  }),
  getProfilesApi: () => ({
    getMyProfile: (...args: unknown[]) => getMyProfileMock(...args),
  }),
}))
vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

const { GET } = await import("./route")

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  findAccountByIdMock.mockResolvedValue({ id: "a1", username: "alice" })
  getMyProfileMock.mockResolvedValue({
    handle: "alice",
    displayName: "Alice",
    bio: null,
    avatarUrl: null,
    interests: [],
    status: "VISIBLE",
  })
})

describe("GET /api/profile", () => {
  it("returns 401 without a session", async () => {
    sessionFromRequestMock.mockReturnValue(null)

    const response = await GET(new NextRequest("http://localhost/api/profile"))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(getMyProfileMock).not.toHaveBeenCalled()
  })

  it("returns 200 with my profile body", async () => {
    const response = await GET(new NextRequest("http://localhost/api/profile"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      handle: "alice",
      displayName: "Alice",
      bio: null,
      avatarUrl: null,
      interests: [],
      status: "VISIBLE",
    })
    expect(findAccountByIdMock).toHaveBeenCalledWith("a1")
    expect(getMyProfileMock).toHaveBeenCalledWith({ clientId: "c1", username: "alice" })
  })
})
