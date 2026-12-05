import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const readWorkersMock = vi.fn()
const isAdminRequestMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ readWorkers: (...args: unknown[]) => readWorkersMock(...args) }))

const { GET } = await import("./route")

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
})

describe("GET /api/admin/workers", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await GET(new NextRequest("http://localhost/api/admin/workers"))

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readWorkersMock).not.toHaveBeenCalled()
  })

  it("returns workers list for admin", async () => {
    readWorkersMock.mockResolvedValue([{ key: "p2p", label: "P2P", intervalSeconds: 300, enabled: true, lastRunAt: null, lastStatus: null, lastDurationMs: null, lastError: null, nextRunAt: null, series: null }])

    const response = await GET(new NextRequest("http://localhost/api/admin/workers"))

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual([{ key: "p2p", label: "P2P", intervalSeconds: 300, enabled: true, lastRunAt: null, lastStatus: null, lastDurationMs: null, lastError: null, nextRunAt: null, series: null }])
    expect(readWorkersMock).toHaveBeenCalledWith({})
  })
})
