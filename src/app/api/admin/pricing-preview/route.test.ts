import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const previewProductSellPriceEgpMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  previewProductSellPriceEgp: (...args: unknown[]) => previewProductSellPriceEgpMock(...args),
}))

const { POST } = await import("./route")

function post(body: unknown, raw?: string): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/admin/pricing-preview", {
      method: "POST",
      body: raw ?? JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  previewProductSellPriceEgpMock.mockResolvedValue([
    { value: 49000, currency: "EGP" },
    { value: 0, currency: "EGP" },
  ])
})

describe("POST /api/admin/pricing-preview", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await post({ amounts: [1000] })
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(previewProductSellPriceEgpMock).not.toHaveBeenCalled()
  })

  it("returns 400 for malformed body / amounts", async () => {
    const cases = [null, [], { amounts: "nope" }, {}, "x", { amount: [1] }]
    for (const body of cases) {
      const response = await post(body)
      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    }
  })

  it("returns 400 for non-integer, negative, and too many amounts", async () => {
    const bad = [
      { amounts: [1.2] },
      { amounts: [-5] },
      { amounts: [Number.MAX_SAFE_INTEGER + 1] },
      { amounts: ["1"] },
      { amounts: Array.from({ length: 21 }, () => 1) },
    ]
    for (const body of bad) {
      const response = await post(body)
      expect(response.status).toBe(400)
      await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    }
  })

  it("returns 400 for invalid json", async () => {
    const response = await post(null, "{")
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
  })

  it("returns 503 when WAC is unavailable", async () => {
    previewProductSellPriceEgpMock.mockResolvedValue(null)
    const response = await post({ amounts: [1000] })
    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({ error: "pricing_unavailable" })
  })

  it("returns 200 with EGP amounts and no rate key", async () => {
    const response = await post({ amounts: [1000, 0] })
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body).toEqual({
      egp: [
        { value: 49000, currency: "EGP" },
        { value: 0, currency: "EGP" },
      ],
    })
    expect("rate" in body).toBe(false)
    expect("wac" in body).toBe(false)
    expect(previewProductSellPriceEgpMock).toHaveBeenCalledWith({}, [1000, 0])
  })
})
