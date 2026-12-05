import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const orderActionMock = vi.fn()
const isAdminRequestMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({ orderAction: (...args: unknown[]) => orderActionMock(...args) }))

const { POST } = await import("./route")

function postAction(body: unknown, id = "o1"): Promise<Response> {
  return POST(
    new NextRequest(`http://localhost/api/admin/orders/${id}/action`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  )
}

function postMalformed(id = "o1"): Promise<Response> {
  return POST(
    new NextRequest(`http://localhost/api/admin/orders/${id}/action`, {
      method: "POST",
      body: "{",
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  orderActionMock.mockResolvedValue({ ok: true })
})

describe("POST /api/admin/orders/[id]/action", () => {
  it("rejects unauthenticated requests", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await postAction({ action: "confirm-payment" })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(orderActionMock).not.toHaveBeenCalled()
  })

  it("returns 400 on malformed JSON body", async () => {
    const response = await postMalformed()

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
    expect(orderActionMock).not.toHaveBeenCalled()
  })

  it.each(["confirm-payment", "expire", "fulfil", "sync", "refund"])(
    "passes dynamic id and %s action to orchestration and returns json",
    async (action) => {
      const response = await postAction({ action }, "order-123")

      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({ ok: true })
      expect(orderActionMock).toHaveBeenCalledWith({}, { orderId: "order-123", action })
    },
  )

  it("rejects unknown action with 400", async () => {
    const response = await postAction({ action: "nope" })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid-action" })
    expect(orderActionMock).not.toHaveBeenCalled()
  })

  it("rejects missing action with 400", async () => {
    const response = await postAction({})

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid-action" })
    expect(orderActionMock).not.toHaveBeenCalled()
  })

  it("returns 400 failure when orchestration fails", async () => {
    orderActionMock.mockResolvedValue({ ok: false, error: "not-found" })

    const response = await postAction({ action: "sync" })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "not-found" })
  })
})
