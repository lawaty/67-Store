import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const createManualOrderMock = vi.fn()
const isAdminRequestMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ createManualOrder: (...args: unknown[]) => createManualOrderMock(...args) }))

const { POST } = await import("./route")

function postManual(body: unknown): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/admin/orders/manual", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  )
}

function postMalformed(): Promise<Response> {
  return POST(
    new NextRequest("http://localhost/api/admin/orders/manual", {
      method: "POST",
      body: "{",
      headers: { "content-type": "application/json" },
    }),
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  createManualOrderMock.mockResolvedValue({ ok: true, order: { id: "o1" } })
})

describe("POST /api/admin/orders/manual", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await postManual({
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
    })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(createManualOrderMock).not.toHaveBeenCalled()
  })

  it("returns 400 on malformed JSON body", async () => {
    const response = await postMalformed()

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(createManualOrderMock).not.toHaveBeenCalled()
  })

  it("passes the exact payload to the orchestration and returns json on success", async () => {
    const response = await postManual({
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      playerName: "Player",
    })

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true, order: { id: "o1" } })
    expect(createManualOrderMock).toHaveBeenCalledWith(
      {},
      { clientId: "c1", productId: "p1", userId: "u1", serverId: "s1", playerName: "Player" },
    )
  })

  it("omits non-string playerName from payload", async () => {
    await postManual({
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
      playerName: 123,
    })

    expect(createManualOrderMock).toHaveBeenCalledWith(
      {},
      { clientId: "c1", productId: "p1", userId: "u1", serverId: "s1" },
    )
  })

  it.each([
    { productId: "p1", userId: "u1", serverId: "s1" },
    { clientId: "c1", userId: "u1", serverId: "s1" },
    { clientId: "c1", productId: "p1", serverId: "s1" },
    { clientId: "c1", productId: "p1", userId: "u1" },
    { clientId: "", productId: "p1", userId: "u1", serverId: "s1" },
    { clientId: "c1", productId: "", userId: "u1", serverId: "s1" },
    { clientId: "c1", productId: "p1", userId: "", serverId: "s1" },
    { clientId: "c1", productId: "p1", userId: "u1", serverId: "" },
  ])("rejects invalid payload %j", async (body) => {
    const response = await postManual(body)

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(createManualOrderMock).not.toHaveBeenCalled()
  })

  it("returns 400 failure when orchestration fails", async () => {
    createManualOrderMock.mockResolvedValue({ ok: false, error: "product-not-found" })

    const response = await postManual({
      clientId: "c1",
      productId: "p1",
      userId: "u1",
      serverId: "s1",
    })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "product-not-found" })
  })
})
