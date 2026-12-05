import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readProductHistoryMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ readProductHistory: (...args: unknown[]) => readProductHistoryMock(...args) }))

const { GET } = await import("./route")

function getHistory(id: string, query = ""): Promise<Response> {
  return GET(
    new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/history${query}`),
    { params: Promise.resolve({ id }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readProductHistoryMock.mockResolvedValue({ productId: "p1", windows: [] })
})

describe("GET /api/admin/products/[id]/history", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await getHistory("p1")

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readProductHistoryMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the resolved payload when authenticated", async () => {
    readProductHistoryMock.mockResolvedValue({
      productId: "p1",
      windows: [
        {
          windowStart: "2026-01-01T00:00:00.000Z",
          windowSeconds: 21600,
          minValue: 100,
          maxValue: 200,
          avgValue: 150,
          currentValue: 120,
          sampleCount: 3,
          updatedAt: "2026-01-01T06:00:00.000Z",
        },
      ],
    })
    const response = await getHistory("p1")

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      productId: "p1",
      windows: [
        {
          windowStart: "2026-01-01T00:00:00.000Z",
          windowSeconds: 21600,
          minValue: 100,
          maxValue: 200,
          avgValue: 150,
          currentValue: 120,
          sampleCount: 3,
          updatedAt: "2026-01-01T06:00:00.000Z",
        },
      ],
    })
    expect(readProductHistoryMock).toHaveBeenCalledWith({}, "p1", 200)
  })

  it("clamps limit values as specified", async () => {
    await getHistory("p1", "?limit=5000")
    expect(readProductHistoryMock).toHaveBeenLastCalledWith({}, "p1", 1000)

    await getHistory("p1", "?limit=abc")
    expect(readProductHistoryMock).toHaveBeenLastCalledWith({}, "p1", 200)

    await getHistory("p1", "?limit=0")
    expect(readProductHistoryMock).toHaveBeenLastCalledWith({}, "p1", 1)

    await getHistory("p1", "")
    expect(readProductHistoryMock).toHaveBeenLastCalledWith({}, "p1", 200)
  })
})
