import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"


const readAccountMock = vi.fn()
const updateAccountIdentityMock = vi.fn()
const sessionFromRequestMock = vi.fn()

vi.mock("@/api/container", () => ({
  getContainer: () => ({}),
}))
vi.mock("@/api/auth", () => ({ sessionFromRequest: (request: Request) => sessionFromRequestMock(request) }))
vi.mock("@/api/account", () => ({
  readAccount: (...args: unknown[]) => readAccountMock(...args),
  updateAccountIdentity: (...args: unknown[]) => updateAccountIdentityMock(...args),
}))

const { PATCH, GET } = await import("./route")

function patch(body: unknown): Promise<Response> {
  return PATCH(
    new NextRequest("http://localhost/api/account", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  )
}

function getAccount(): Promise<Response> {
  return GET(new NextRequest("http://localhost/api/account"))
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  updateAccountIdentityMock.mockResolvedValue({ username: "a", email: "a@example.com", avatar: null })
})

describe("GET /api/account", () => {
  it("returns 401 without a session", async () => {
    sessionFromRequestMock.mockReturnValue(null)

    const response = await getAccount()

    expect(response.status).toBe(401)
    expect(readAccountMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the account", async () => {
    readAccountMock.mockResolvedValue({ identity: { username: "a", email: "a@example.com", avatar: null } })

    const response = await getAccount()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ identity: { username: "a", email: "a@example.com", avatar: null } })
  })

  it("returns 404 when the account is missing", async () => {
    readAccountMock.mockResolvedValue(null)

    const response = await getAccount()

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })
})

describe("PATCH /api/account", () => {
  it("returns 401 without session", async () => {
    sessionFromRequestMock.mockReturnValue(null)

    const response = await patch({ username: "new" })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(updateAccountIdentityMock).not.toHaveBeenCalled()
  })

  it("returns 400 for a bad body", async () => {
    const response = await PATCH(
      new NextRequest("http://localhost/api/account", {
        method: "PATCH",
        body: "not-json",
        headers: { "Content-Type": "application/json" },
      }),
    )

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(updateAccountIdentityMock).not.toHaveBeenCalled()
  })

  it("returns 400 username_taken", async () => {
    updateAccountIdentityMock.mockRejectedValue(
      Object.assign(new Error("username_taken"), { name: "AccountError" }),
    )

    const response = await patch({ username: "taken" })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "username_taken" })
  })

  it("returns 400 invalid_username and invalid_avatar", async () => {
    for (const code of ["invalid_username", "invalid_avatar"]) {
      updateAccountIdentityMock.mockRejectedValueOnce(
        Object.assign(new Error(code), { name: "AccountError" }),
      )

      const response = await patch({ username: "new", avatar: "spark" })

      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({ error: code })
    }
  })

  it("returns 400 for wrong field types", async () => {
    const usernameResponse = await patch({ username: 42 })
    expect(usernameResponse.status).toBe(400)
    await expect(usernameResponse.json()).resolves.toEqual({ error: "invalid" })

    const avatarResponse = await patch({ avatar: 42 })
    expect(avatarResponse.status).toBe(400)
    await expect(avatarResponse.json()).resolves.toEqual({ error: "invalid" })
    expect(updateAccountIdentityMock).not.toHaveBeenCalled()
  })

  it("returns 404 when the account is missing", async () => {
    updateAccountIdentityMock.mockResolvedValue(null)

    const response = await patch({ username: "new" })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("accepts a null avatar and returns 200", async () => {
    updateAccountIdentityMock.mockResolvedValue({ username: "new", email: "a@example.com", avatar: null })

    const response = await patch({ username: "new", avatar: null })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      identity: { username: "new", email: "a@example.com", avatar: null },
    })
    expect(updateAccountIdentityMock).toHaveBeenCalledWith({}, { accountId: "a1", clientId: "c1" }, {
      username: "new",
      avatar: null,
    })
  })

  it("returns 200 success", async () => {
    updateAccountIdentityMock.mockResolvedValue({ username: "new", email: "a@example.com", avatar: "spark" })

    const response = await patch({ username: "new", avatar: "spark" })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      identity: { username: "new", email: "a@example.com", avatar: "spark" },
    })
  })
})
