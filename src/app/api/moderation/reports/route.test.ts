import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { AlreadyReportedError } from "@/api/moderation"

const sessionFromRequestMock = vi.fn()
const reportMock = vi.fn()

vi.mock("@/api/container", () => ({
  getModerationApi: () => ({
    report: (...args: unknown[]) => reportMock(...args),
  }),
}))
vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

const { POST } = await import("./route")

function req(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/moderation/reports", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })
  reportMock.mockResolvedValue({ hidden: false })
})

describe("POST /api/moderation/reports", () => {
  it("returns 401 without a session", async () => {
    sessionFromRequestMock.mockReturnValue(null)

    const response = await POST(req({ targetType: "POST", targetId: "p1", reason: "SPAM" }))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(reportMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid body (missing fields)", async () => {
    const response = await POST(req({ targetType: "POST" }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
    expect(reportMock).not.toHaveBeenCalled()
  })

  it("returns 400 for invalid targetType", async () => {
    const response = await POST(req({ targetType: "USER", targetId: "p1", reason: "SPAM" }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
  })

  it("returns 400 for invalid reason", async () => {
    const response = await POST(req({ targetType: "POST", targetId: "p1", reason: "BAD" }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
  })

  it("returns 400 for malformed json", async () => {
    const response = await POST(new NextRequest("http://localhost/api/moderation/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_body" })
  })

  it("returns 409 when already reported", async () => {
    reportMock.mockRejectedValue(new AlreadyReportedError())

    const response = await POST(req({ targetType: "POST", targetId: "p1", reason: "SPAM" }))

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({ error: "already_reported" })
  })

  it("returns 200 with hidden flag on success", async () => {
    reportMock.mockResolvedValue({ hidden: true })

    const response = await POST(req({ targetType: "COMMENT", targetId: "cm1", reason: "SEXUAL", note: "bad" }))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ hidden: true })
    expect(reportMock).toHaveBeenCalledWith("c1", {
      targetType: "COMMENT",
      targetId: "cm1",
      reason: "SEXUAL",
      note: "bad",
    })
  })

  it("trims note and omits empty note", async () => {
    reportMock.mockResolvedValue({ hidden: false })

    const response = await POST(req({ targetType: "POST", targetId: "p1", reason: "SPAM", note: "   " }))

    expect(response.status).toBe(200)
    expect(reportMock).toHaveBeenCalledWith("c1", {
      targetType: "POST",
      targetId: "p1",
      reason: "SPAM",
    })
  })
})
