import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const isAdminRequestMock = vi.fn()
const readProductPricingViewMock = vi.fn()
const saveProductPricingFormulaMock = vi.fn()

vi.mock("@/api/container", () => ({ getContainer: () => ({}) }))
vi.mock("@/api/auth", () => ({ isAdminRequest: (request: Request) => isAdminRequestMock(request) }))
vi.mock("@/api/admin", () => ({
  readProductPricingView: (...args: unknown[]) => readProductPricingViewMock(...args),
  saveProductPricingFormula: (...args: unknown[]) => saveProductPricingFormulaMock(...args),
}))

const { GET, PUT } = await import("./route")

function getPricing(id: string): Promise<Response> {
  return GET(new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/pricing`), {
    params: Promise.resolve({ id }),
  })
}

function putPricing(id: string, body: unknown, raw?: string): Promise<Response> {
  return PUT(
    new NextRequest(`http://localhost/api/admin/products/${encodeURIComponent(id)}/pricing`, {
      method: "PUT",
      body: raw ?? JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
    { params: Promise.resolve({ id }) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  isAdminRequestMock.mockReturnValue(true)
  readProductPricingViewMock.mockResolvedValue({
    productId: "p1",
    pricing: { markupMultiplierPercent: 10000, markupAdjustmentPercent: 0, guardExempt: false },
    maxEffectivePercent: 10000,
    egpRate: 48.5,
    guard: {
      passThroughPercent: 250,
      capPercent: 300,
      floorPercent: 300,
      baseReservePercent: 500,
      marketEgpPerUsdtValue: null,
      wacEgpPerUsdtValue: 5000,
      guardPercent: 0,
    },
    tiers: [
      {
        key: "base",
        title: "بدون استهلاك",
        coins: 0,
        layer: "vip",
        resolvedPercent: 2000,
        effectivePercent: 2000,
        price: { value: 120, currency: "USD" },
        egp: { value: 5760, currency: "EGP" },
        coinsOut: 24,
        trace: {
          v: 1,
          inputs: {
            costValue: 1000,
            resolvedPercent: 2000,
            markupLayer: "vip",
            markupMultiplierPercent: 10000,
            markupAdjustmentPercent: 0,
            guardPercent: 0,
            maxEffectivePercent: 10000,
          },
          steps: [],
          effectivePercent: 2000,
          finalPriceValue: 120,
          guardSurchargeValue: 0,
        },
      },
    ],
  })
  saveProductPricingFormulaMock.mockResolvedValue({ ok: true })
})

describe("GET /api/admin/products/[id]/pricing", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await getPricing("p1")
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(readProductPricingViewMock).not.toHaveBeenCalled()
  })

  it("returns 200 with tiers non-empty and trace.finalPriceValue === tier.price.value", async () => {
    const response = await getPricing("p1")
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(Array.isArray(body.tiers)).toBe(true)
    expect(body.tiers.length).toBeGreaterThan(0)
    for (const tier of body.tiers) {
      expect(tier.trace.finalPriceValue).toBe(tier.price.value)
    }
    expect(readProductPricingViewMock).toHaveBeenCalledWith({}, "p1")
  })

  it("returns 404 for an unknown product", async () => {
    readProductPricingViewMock.mockResolvedValue(null)
    const response = await getPricing("missing")
    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 503 when pricing data is unavailable", async () => {
    readProductPricingViewMock.mockRejectedValueOnce(new Error("WAC unavailable"))

    const response = await getPricing("p1")

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({ error: "pricing_unavailable" })
  })

  it("accepts an encoded id with colon and resolves the same view", async () => {
    const response = await getPricing("mlbb:2719")
    expect(response.status).toBe(200)
    expect(readProductPricingViewMock).toHaveBeenCalledWith({}, "mlbb:2719")
  })
})

describe("PUT /api/admin/products/[id]/pricing", () => {
  it("rejects unauthenticated requests with 401", async () => {
    isAdminRequestMock.mockReturnValue(false)
    const response = await putPricing("p1", { markupMultiplierPercent: 10000 })
    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({ error: "unauthorized" })
    expect(saveProductPricingFormulaMock).not.toHaveBeenCalled()
  })

  it("returns 200 on valid body and subsequent GET reflects saved formula", async () => {
    const formula = { markupMultiplierPercent: 12000, markupAdjustmentPercent: 100, guardExempt: false }
    const response = await putPricing("p1", formula)
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ ok: true })
    expect(saveProductPricingFormulaMock).toHaveBeenCalledWith({}, "p1", formula)

    readProductPricingViewMock.mockResolvedValueOnce({
      productId: "p1",
      pricing: formula,
      maxEffectivePercent: 10000,
      egpRate: 48.5,
      guard: {
        passThroughPercent: 250,
        capPercent: 300,
        floorPercent: 300,
        baseReservePercent: 500,
        marketEgpPerUsdtValue: null,
        wacEgpPerUsdtValue: 5000,
        guardPercent: 0,
      },
      tiers: [],
    })
    const getResponse = await getPricing("p1")
    expect(getResponse.status).toBe(200)
    const view = await getResponse.json()
    expect(view.pricing).toEqual(formula)
  })

  it("returns 400 for out-of-range multiplier", async () => {
    saveProductPricingFormulaMock.mockResolvedValue({ ok: false, error: "invalid" })
    const response = await putPricing("p1", { markupMultiplierPercent: 1000 })
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "invalid" })
  })

  it("returns 404 when the product does not exist", async () => {
    saveProductPricingFormulaMock.mockResolvedValue({ ok: false, error: "not_found" })

    const response = await putPricing("missing", { markupMultiplierPercent: 10000 })

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: "not_found" })
  })

  it("returns 400 for malformed JSON", async () => {
    const response = await putPricing("p1", null, "{bad")
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    expect(saveProductPricingFormulaMock).not.toHaveBeenCalled()
  })
})
