import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const listProductsMock = vi.fn()
const isAdminRequestMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ listProducts: (...args: unknown[]) => listProductsMock(...args) }))

const { GET } = await import("./route")

function getOptions(): Promise<Response> {
  return GET(new NextRequest("http://localhost/api/admin/products/options", { method: "GET" }))
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  listProductsMock.mockResolvedValue([{ id: "p1", name: "Pack" }])
})

describe("GET /api/admin/products/options", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await getOptions()

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(listProductsMock).not.toHaveBeenCalled()
  })

  it("returns the orchestration result", async () => {
    const response = await getOptions()

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual([{ id: "p1", name: "Pack" }])
    expect(listProductsMock).toHaveBeenCalledWith({})
  })
})
