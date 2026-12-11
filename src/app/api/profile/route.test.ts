import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { ProfileValidationError } from "@/api/profiles"

const sessionFromRequestMock = vi.fn()
const getMyProfileMock = vi.fn()
const updateProfileMock = vi.fn()
const findAccountByIdMock = vi.fn()

vi.mock("@/api/container", () => ({
  getContainer: () => ({
    accounts: { findById: (...args: unknown[]) => findAccountByIdMock(...args) },
  }),
  getProfilesApi: () => ({
    getMyProfile: (...args: unknown[]) => getMyProfileMock(...args),
    updateProfile: (...args: unknown[]) => updateProfileMock(...args),
  }),
}))
vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

const { GET, PATCH } = await import("./route")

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
  updateProfileMock.mockResolvedValue({
    handle: "alice",
    displayName: "New Name",
    bio: "hi",
    avatarUrl: null,
    interests: ["mlbb"],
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

describe("PATCH /api/profile", () => {
  it("returns 401 without a session", async () => {
    sessionFromRequestMock.mockReturnValue(null)

    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", { method: "PATCH", body: JSON.stringify({ displayName: "X" }) }),
    )

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(updateProfileMock).not.toHaveBeenCalled()
  })

  it("returns 400 on invalid JSON body", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: "{",
        headers: { "content-type": "application/json" },
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
  })

  it("returns 400 on invalid body shape", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: 123 }),
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
    expect(updateProfileMock).not.toHaveBeenCalled()
  })

  it("returns 400 on unknown fields", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ handle: "hacker" }),
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
  })

  it("returns 200 with updated DTO", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: "New Name",
          bio: "hi",
          avatarUrl: null,
          interests: ["mlbb"],
        }),
      }),
    )

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      handle: "alice",
      displayName: "New Name",
      bio: "hi",
      avatarUrl: null,
      interests: ["mlbb"],
      status: "VISIBLE",
    })
    expect(updateProfileMock).toHaveBeenCalledWith({
      clientId: "c1",
      patch: { displayName: "New Name", bio: "hi", avatarUrl: null, interests: ["mlbb"] },
    })
  })

  it("returns 404 when profile does not exist", async () => {
    updateProfileMock.mockResolvedValue(null)

    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "New Name" }),
      }),
    )

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("maps ProfileValidationError to 400 invalid_body", async () => {
    updateProfileMock.mockRejectedValue(new ProfileValidationError("bad"))

    const response = await PATCH(
      new NextRequest("http://localhost/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: "New Name" }),
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
  })
})
