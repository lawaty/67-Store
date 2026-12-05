import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readProductStatsMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ readProductStats: (...args: unknown[]) => readProductStatsMock(...args) }))

const { GET } = await import("./route")

function getStats(id: string): Promise<Response> {
  return GET(new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/stats`), {
    params: Promise.resolve({ id }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readProductStatsMock.mockResolvedValue(null)
})

describe("GET /api/admin/products/[id]/stats", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await getStats("p1")

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readProductStatsMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the resolved payload when authenticated", async () => {
    readProductStatsMock.mockResolvedValue({
      productId: "p1",
      currency: "USD",
      monthStart: "2026-11-01T00:00:00.000Z",
      lifetime: { orders: 5, cogsValue: 100, profitValue: 20 },
      thisMonth: { orders: 2, cogsValue: 40, profitValue: 8 },
    })

    const response = await getStats("p1")

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      productId: "p1",
      currency: "USD",
      monthStart: "2026-11-01T00:00:00.000Z",
      lifetime: { orders: 5, cogsValue: 100, profitValue: 20 },
      thisMonth: { orders: 2, cogsValue: 40, profitValue: 8 },
    })
    expect(readProductStatsMock).toHaveBeenCalledWith({}, "p1")
  })

  it("returns 404 when the service returns null", async () => {
    readProductStatsMock.mockResolvedValue(null)

    const response = await getStats("missing")

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
    expect(readProductStatsMock).toHaveBeenCalledWith({}, "missing")
  })
})
