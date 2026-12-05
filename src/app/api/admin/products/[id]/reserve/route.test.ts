import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readProductReserveViewMock = vi.fn()
const saveProductReserveCeilingMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  readProductReserveView: (...args: unknown[]) => readProductReserveViewMock(...args),
  saveProductReserveCeiling: (...args: unknown[]) => saveProductReserveCeilingMock(...args),
}))

const { GET, PUT } = await import("./route")

function getReserve(id: string): Promise<Response> {
  return GET(new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/reserve`), {
    params: Promise.resolve({ id }),
  })
}

function putReserve(id: string, body: unknown, raw?: string): Promise<Response> {
  return PUT(
    new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/reserve`, {
      method: "PUT",
      body: raw ?? JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

const view = {
  productId: "p1",
  currency: "EGP",
  ceilingValue: 1000,
  defaultCeilingValue: 1000,
  isCustomCeiling: false,
  balanceValue: 250,
  headroomValue: 750,
  overflowTotalValue: 0,
  movements: [],
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readProductReserveViewMock.mockResolvedValue(view)
  saveProductReserveCeilingMock.mockResolvedValue({ ok: true })
})

describe("GET /api/admin/products/[id]/reserve", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await getReserve("p1")
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readProductReserveViewMock).not.toHaveBeenCalled()
  })

  it("returns 404 when readProductReserveView returns null", async () => {
    readProductReserveViewMock.mockResolvedValue(null)
    const response = await getReserve("missing")
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 200 with the view", async () => {
    const response = await getReserve("p1")
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(view)
    expect(readProductReserveViewMock).toHaveBeenCalledWith({}, "p1")
  })
})

describe("PUT /api/admin/products/[id]/reserve", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await putReserve("p1", { ceilingValue: 1000 })
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(saveProductReserveCeilingMock).not.toHaveBeenCalled()
  })

  it("returns 400 on a non-JSON body", async () => {
    const response = await putReserve("p1", null, "{bad")
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    expect(saveProductReserveCeilingMock).not.toHaveBeenCalled()
  })

  it("returns 400 when saveProductReserveCeiling returns invalid_ceiling", async () => {
    saveProductReserveCeilingMock.mockResolvedValue({ ok: false, error: "invalid_ceiling" })
    const response = await putReserve("p1", { ceilingValue: -1 })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid_ceiling" })
  })

  it("returns 200 when saveProductReserveCeiling returns ok", async () => {
    const response = await putReserve("p1", { ceilingValue: 1000 })
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(saveProductReserveCeilingMock).toHaveBeenCalledWith({}, "p1", { ceilingValue: 1000 })
  })
})
