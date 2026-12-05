import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const readWorkerMock = vi.fn()
const saveWorkerSettingsMock = vi.fn()
const isAdminRequestMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  readWorker: (...args: unknown[]) => readWorkerMock(...args),
  saveWorkerSettings: (...args: unknown[]) => saveWorkerSettingsMock(...args),
}))

const { GET, PATCH } = await import("./route")
const ctx = (key: string) => ({ params: Promise.resolve({ key }) })

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
})

describe("GET /api/admin/workers/[key]", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await GET(new NextRequest("http://localhost/api/admin/workers/p2p"), ctx("p2p"))
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("returns detail for admin", async () => {
    readWorkerMock.mockResolvedValue({ worker: { key: "p2p" }, runs: [], logs: [] })
    const response = await GET(new NextRequest("http://localhost/api/admin/workers/p2p"), ctx("p2p"))
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ worker: { key: "p2p" }, runs: [], logs: [] })
    expect(readWorkerMock).toHaveBeenCalledWith({}, "p2p")
  })

  it("maps unknown worker to 404", async () => {
    readWorkerMock.mockRejectedValue(new Error("unknown_worker"))
    const response = await GET(new NextRequest("http://localhost/api/admin/workers/nope"), ctx("nope"))
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })
})

describe("PATCH /api/admin/workers/[key]", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await PATCH(new NextRequest("http://localhost/api/admin/workers/p2p", { method: "PATCH" }), ctx("p2p"))
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
  })

  it("rejects invalid JSON and invalid shape", async () => {
    const badJson = await PATCH(
      new NextRequest("http://localhost/api/admin/workers/p2p", { method: "PATCH", body: "nope", headers: { "content-type": "application/json" } }),
      ctx("p2p"),
    )
    expect(badJson.status).toBe(400)

    const badShape = await PATCH(
      new NextRequest("http://localhost/api/admin/workers/p2p", { method: "PATCH", body: JSON.stringify({ intervalSeconds: "1", enabled: true }) }),
      ctx("p2p"),
    )
    expect(badShape.status).toBe(400)
    expect(saveWorkerSettingsMock).not.toHaveBeenCalled()
  })

  it("saves settings and returns updated worker", async () => {
    saveWorkerSettingsMock.mockResolvedValue({ key: "p2p", intervalSeconds: 120, enabled: false, series: null })
    const response = await PATCH(
      new NextRequest("http://localhost/api/admin/workers/p2p", {
        method: "PATCH",
        body: JSON.stringify({ intervalSeconds: 120, enabled: false, windowSeconds: 7200 }),
      }),
      ctx("p2p"),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ key: "p2p", intervalSeconds: 120, enabled: false, series: null })
    expect(saveWorkerSettingsMock).toHaveBeenCalledWith({}, "p2p", { intervalSeconds: 120, enabled: false, windowSeconds: 7200 })
  })

  it("maps unknown worker and invalid input", async () => {
    saveWorkerSettingsMock.mockRejectedValueOnce(new Error("unknown_worker"))
    const nf = await PATCH(
      new NextRequest("http://localhost/api/admin/workers/nope", { method: "PATCH", body: JSON.stringify({ intervalSeconds: 60, enabled: true }) }),
      ctx("nope"),
    )
    expect(nf.status).toBe(404)

    saveWorkerSettingsMock.mockRejectedValueOnce(new Error("Invalid worker intervalSeconds"))
    const bad = await PATCH(
      new NextRequest("http://localhost/api/admin/workers/p2p", { method: "PATCH", body: JSON.stringify({ intervalSeconds: 1, enabled: true }) }),
      ctx("p2p"),
    )
    expect(bad.status).toBe(400)
  })
})
