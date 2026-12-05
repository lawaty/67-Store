import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readProductActivityMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ readProductActivity: (...args: unknown[]) => readProductActivityMock(...args) }))

const { GET } = await import("./route")

function getActivity(id: string, query = ""): Promise<Response> {
  return GET(
    new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/activity${query}`),
    { params: Promise.resolve({ id }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readProductActivityMock.mockResolvedValue({ productId: "p1", items: [] })
})

describe("GET /api/admin/products/[id]/activity", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await getActivity("p1")

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readProductActivityMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the resolved payload when authenticated", async () => {
    readProductActivityMock.mockResolvedValue({ productId: "p1", items: [] })
    const response = await getActivity("p1")

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ productId: "p1", items: [] })
    expect(readProductActivityMock).toHaveBeenCalledWith({}, "p1", 200)
  })

  it("clamps limit values as specified", async () => {
    await getActivity("p1", "?limit=5000")
    expect(readProductActivityMock).toHaveBeenLastCalledWith({}, "p1", 1000)

    await getActivity("p1", "?limit=abc")
    expect(readProductActivityMock).toHaveBeenLastCalledWith({}, "p1", 200)

    await getActivity("p1", "?limit=0")
    expect(readProductActivityMock).toHaveBeenLastCalledWith({}, "p1", 1)

    await getActivity("p1", "")
    expect(readProductActivityMock).toHaveBeenLastCalledWith({}, "p1", 200)
  })
})
