import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const adjustProductReserveMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  adjustProductReserve: (...args: unknown[]) => adjustProductReserveMock(...args),
}))

const { POST } = await import("./route")

function postAdjust(id: string, body: unknown, raw?: string): Promise<Response> {
  return POST(
    new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/reserve/adjust`, {
      method: "POST",
      body: raw ?? JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  adjustProductReserveMock.mockResolvedValue({ ok: true, appliedValue: 50, rejectedValue: 0 })
})

describe("POST /api/admin/products/[id]/reserve/adjust", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await postAdjust("p1", { action: "reserve", value: 50 })
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(adjustProductReserveMock).not.toHaveBeenCalled()
  })

  it("returns 400 on a non-JSON body", async () => {
    const response = await postAdjust("p1", null, "{bad")
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    expect(adjustProductReserveMock).not.toHaveBeenCalled()
  })

  it("returns 400 when adjustProductReserve returns invalid_value", async () => {
    adjustProductReserveMock.mockResolvedValue({ ok: false, error: "invalid_value" })
    const response = await postAdjust("p1", { action: "reserve", value: 0 })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_value" })
  })

  it("returns 200 with appliedValue and rejectedValue", async () => {
    adjustProductReserveMock.mockResolvedValue({ ok: true, appliedValue: 30, rejectedValue: 20 })
    const response = await postAdjust("p1", { action: "reserve", value: 50 })
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true, appliedValue: 30, rejectedValue: 20 })
    expect(adjustProductReserveMock).toHaveBeenCalledWith({}, "p1", { action: "reserve", value: 50 })
  })
})
