import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readProductSellPricesMock = vi.fn()
const saveProductSellPricesMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  readProductSellPrices: (...args: unknown[]) => readProductSellPricesMock(...args),
  saveProductSellPrices: (...args: unknown[]) => saveProductSellPricesMock(...args),
}))

const { GET, PUT } = await import("./route")

function getSellPrices(id: string): Promise<Response> {
  return GET(new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/sell-prices`), {
    params: Promise.resolve({ id }),
  })
}

function putSellPrices(id: string, body: unknown, raw?: string): Promise<Response> {
  return PUT(
    new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/sell-prices`, {
      method: "PUT",
      body: raw ?? JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

const view = {
  costValue: 100,
  currency: "USD",
  prices: [
    {
      levelKey: "vip",
      costValue: 100,
      reservePercent: 2000,
      profitPercent: 3000,
      reserveValue: 20,
      profitValue: 30,
      priceValue: 150,
      currency: "USD",
      confirmedAt: "2026-01-01T00:00:00.000Z",
    },
  ],
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readProductSellPricesMock.mockResolvedValue(view)
  saveProductSellPricesMock.mockResolvedValue({ ok: true })
})

describe("GET /api/admin/products/[id]/sell-prices", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await getSellPrices("p1")
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readProductSellPricesMock).not.toHaveBeenCalled()
  })

  it("returns 200 with sell prices view", async () => {
    const response = await getSellPrices("p1")
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(view)
    expect(readProductSellPricesMock).toHaveBeenCalledWith({}, "p1")
  })

  it("returns 404 for an unknown product", async () => {
    readProductSellPricesMock.mockResolvedValue(null)
    const response = await getSellPrices("missing")
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("accepts an encoded id", async () => {
    const response = await getSellPrices("mlbb:2719")
    expect(response.status).toBe(200)
    expect(readProductSellPricesMock).toHaveBeenCalledWith({}, "mlbb:2719")
  })
})

describe("PUT /api/admin/products/[id]/sell-prices", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await putSellPrices("p1", { prices: [] })
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(saveProductSellPricesMock).not.toHaveBeenCalled()
  })

  it("returns 200 on valid body", async () => {
    const body = { prices: [{ levelKey: "vip", reservePercent: 2000, profitPercent: 3000, currency: "USD" }] }
    const response = await putSellPrices("p1", body)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(saveProductSellPricesMock).toHaveBeenCalledWith({}, "p1", body)
  })

  it("maps not_found and validation errors", async () => {
    saveProductSellPricesMock.mockResolvedValueOnce({ ok: false, error: "not_found" })
    const r404 = await putSellPrices("p1", { prices: [] })
    expect(r404.status).toBe(404)
    await expect(r404.json()).resolves.toEqual({ error: "not_found" })

    saveProductSellPricesMock.mockResolvedValueOnce({ ok: false, error: "unknown_level_key" })
    const r400 = await putSellPrices("p1", { prices: [] })
    expect(r400.status).toBe(400)
    await expect(r400.json()).resolves.toEqual({ error: "unknown_level_key" })
  })

  it("returns 400 for malformed JSON", async () => {
    const response = await putSellPrices("p1", null, "{bad")
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    expect(saveProductSellPricesMock).not.toHaveBeenCalled()
  })
})
