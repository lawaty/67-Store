import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const applyActionMock = vi.fn()
const isAdminRequestMock = vi.fn()
const sessionFromRequestMock = vi.fn()

vi.mock("@/api/container", () => ({
  getModerationApi: () => ({ applyAction: (...args: unknown[]) => applyActionMock(...args) }),
}))
vi.mock("@/api/auth", () => ({
  isAdminRequest: (request: Request) => isAdminRequestMock(request),
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

const { POST } = await import("./route")

function postAction(body: unknown, id = "r1"): Promise<Response> {
  return POST(
    new NextRequest(`http://localhost/api/moderation/reports/${id}/action`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

function postMalformed(id = "r1"): Promise<Response> {
  return POST(
    new NextRequest(`http://localhost/api/moderation/reports/${id}/action`, {
      method: "POST",
      body: "{",
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

describe("POST /api/moderation/reports/[id]/action", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isAdminRequestMock.mockReturnValue(true)
    sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "admin-client" })
    applyActionMock.mockResolvedValue({
      id: "r1",
      targetType: "POST",
      targetId: "p1",
      status: "ACTIONED",
      reviewedByClientId: "admin-client",
      reviewedAt: "2026-01-01T00:00:00.000Z",
    })
  })

  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await postAction({ action: "DISMISS" })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(applyActionMock).not.toHaveBeenCalled()
  })

  it("returns 400 for malformed json body", async () => {
    const response = await postMalformed()

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
    expect(applyActionMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid action", async () => {
    const response = await postAction({ action: "SUSPEND" })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_action" })
    expect(applyActionMock).not.toHaveBeenCalled()
  })

  it("returns 400 for missing action", async () => {
    const response = await postAction({})

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_action" })
    expect(applyActionMock).not.toHaveBeenCalled()
  })

  it("returns 404 when report is missing", async () => {
    applyActionMock.mockResolvedValue(null)

    const response = await postAction({ action: "DISMISS" }, "missing")

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
    expect(applyActionMock).toHaveBeenCalledWith("admin-client", { reportId: "missing", action: "DISMISS" })
  })

  it("applies action and returns result", async () => {
    const response = await postAction({ action: "HIDE", reason: "bad" }, "r9")

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      id: "r1",
      targetType: "POST",
      targetId: "p1",
      status: "ACTIONED",
      reviewedByClientId: "admin-client",
      reviewedAt: "2026-01-01T00:00:00.000Z",
    })
    expect(applyActionMock).toHaveBeenCalledWith("admin-client", { reportId: "r9", action: "HIDE", reason: "bad" })
  })

  it("normalizes empty reason to null", async () => {
    const response = await postAction({ action: "WARN", reason: "  " }, "r2")

    expect(response.status).toBe(200)
    expect(applyActionMock).toHaveBeenCalledWith("admin-client", { reportId: "r2", action: "WARN", reason: null })
  })
})
