import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const priceAllProductsMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  priceAllProducts: (...args: unknown[]) => priceAllProductsMock(...args),
}))

const { POST } = await import("./route")

function req(): Promise<Response> {
  return POST(new NextRequest("http://localhost/api/admin/products/sell-prices/price-all", { method: "POST" }))
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  priceAllProductsMock.mockResolvedValue({ products: 2, levels: 4, skipped: 1 })
})

describe("POST /api/admin/products/sell-prices/price-all", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await req()
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(priceAllProductsMock).not.toHaveBeenCalled()
  })

  it("returns 200 with count summary", async () => {
    const response = await req()
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ products: 2, levels: 4, skipped: 1 })
    expect(priceAllProductsMock).toHaveBeenCalledWith({})
  })

  it("returns 500 with error on failure", async () => {
    priceAllProductsMock.mockRejectedValueOnce(new Error("boom"))
    const response = await req()
    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({ error: "boom" })
  })
})
