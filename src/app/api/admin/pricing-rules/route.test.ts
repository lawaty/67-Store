import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readPricingRulesViewMock = vi.fn()
const savePricingRulesConfigMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  readPricingRulesView: (...args: unknown[]) => readPricingRulesViewMock(...args),
  savePricingRulesConfig: (...args: unknown[]) => savePricingRulesConfigMock(...args),
}))

const { GET, PUT } = await import("./route")

function getRules(game = "mlbb"): Promise<Response> {
  return GET(new NextRequest(`http://localhost/api/admin/pricing-rules?game=${encodeURIComponent(game)}`))
}

function putRules(game: string, body: unknown, raw?: string): Promise<Response> {
  return PUT(
    new NextRequest(`http://localhost/api/admin/pricing-rules?game=${encodeURIComponent(game)}`, {
      method: "PUT",
      body: raw ?? JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
  )
}

const view = { game: "mlbb", rules: { bands: [] } }

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readPricingRulesViewMock.mockResolvedValue(view)
  savePricingRulesConfigMock.mockResolvedValue({ ok: true })
})

describe("GET /api/admin/pricing-rules", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await getRules()

    expect(response.status).toBe(401)
    expect(readPricingRulesViewMock).not.toHaveBeenCalled()
  })

  it("returns 200 with the rules view", async () => {
    const response = await getRules("mlbb")

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual(view)
    expect(readPricingRulesViewMock).toHaveBeenCalledWith({}, "mlbb")
  })
})

describe("PUT /api/admin/pricing-rules", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)

    const response = await putRules("mlbb", { rules: [] })

    expect(response.status).toBe(401)
    expect(savePricingRulesConfigMock).not.toHaveBeenCalled()
  })

  it("returns 200 when the config is saved", async () => {
    const body = { bands: [] }
    const response = await putRules("mlbb", body)

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(savePricingRulesConfigMock).toHaveBeenCalledWith({}, "mlbb", body)
  })

  it("returns 400 when the config is invalid", async () => {
    savePricingRulesConfigMock.mockResolvedValueOnce({ ok: false, error: "invalid" })

    const response = await putRules("mlbb", { bands: "nope" })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 400 for malformed JSON", async () => {
    const response = await putRules("mlbb", null, "{bad")

    expect(response.status).toBe(400)
    expect(savePricingRulesConfigMock).not.toHaveBeenCalled()
  })
})
