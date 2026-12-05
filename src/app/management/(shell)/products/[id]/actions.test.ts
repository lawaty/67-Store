/**
 * Tests the sell-price server actions: the bulk action writes every level's
 * recommended split, and the per-level action merges with the other confirmed
 * prices, allowing a first-time confirmation.
 */
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ApiError } from "@/frontend/api"

const { put, adminGetOptional, redirect, revalidatePath } = vi.hoisted(() => ({
  put: vi.fn(),
  adminGetOptional: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error("redirect:" + url)
  }),
  revalidatePath: vi.fn(),
}))

vi.mock("@/frontend/server", () => ({
  serverApi: async () => ({ put }),
}))

vi.mock("@/frontend/admin", () => ({
  adminGetOptional: (path: string) => adminGetOptional(path),
}))

vi.mock("next/navigation", () => ({ redirect }))

vi.mock("next/cache", () => ({ revalidatePath }))

import { saveProductSellPrice, saveProductSellPrices } from "./actions"

const pricingView = {
  productId: "p1",
  maxEffectivePercent: 20000,
  guard: { passThroughPercent: 800, capPercent: 1500, floorPercent: 500, marketEgpPerUsdtValue: 4850, wacEgpPerUsdtValue: 4700, guardPercent: 120 },
  tiers: [
    {
      key: "base",
      title: "أساسي",
      coins: 0,
      layer: "base",
      resolvedPercent: 1000,
      effectivePercent: 1120,
      price: { value: 1234, currency: "USD" },
      egp: { value: 59849, currency: "EGP" },
      coinsOut: 10,
      trace: {
        v: 1,
        inputs: { costValue: 1000, resolvedPercent: 1000, markupLayer: "base", markupMultiplierPercent: 12500, markupAdjustmentPercent: 250, guardPercent: 120, maxEffectivePercent: 20000 },
        steps: [],
        effectivePercent: 1120,
        finalPriceValue: 1234,
        guardSurchargeValue: 12,
      },
      recommended: { costValue: 1000, reserveValue: 12, markupValue: 222, priceValue: 1234, reservePercent: 120, profitPercent: 2220 },
    },
    {
      key: "vip",
      title: "VIP",
      coins: 500,
      layer: "vip",
      resolvedPercent: 900,
      effectivePercent: 1020,
      price: { value: 1100, currency: "USD" },
      egp: { value: 53350, currency: "EGP" },
      coinsOut: 12,
      trace: {
        v: 1,
        inputs: { costValue: 1000, resolvedPercent: 900, markupLayer: "vip", markupMultiplierPercent: 12500, markupAdjustmentPercent: 250, guardPercent: 120, maxEffectivePercent: 20000 },
        steps: [],
        effectivePercent: 1020,
        finalPriceValue: 1100,
        guardSurchargeValue: 10,
      },
      recommended: { costValue: 1000, reserveValue: 10, markupValue: 90, priceValue: 1100, reservePercent: 100, profitPercent: 900 },
    },
  ],
}

const confirmedSellPrices = {
  costValue: 1000,
  currency: "USD",
  prices: [
    { levelKey: "base", costValue: 1000, reservePercent: 200, profitPercent: 2140, reserveValue: 20, profitValue: 214, priceValue: 1234, currency: "USD", confirmedAt: "2026-11-10T10:00:00Z" },
  ],
}

function form(entries: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(entries)) data.set(key, value)
  return data
}

function mockFetches({ pricing = pricingView as unknown, sellPrices = confirmedSellPrices as unknown } = {}) {
  adminGetOptional.mockImplementation(async (path: string) => {
    if (path === "/api/admin/products/p1/pricing") return pricing
    if (path === "/api/admin/products/p1/sell-prices") return sellPrices
    throw new Error(`unexpected path: ${path}`)
  })
}

beforeEach(() => {
  put.mockReset()
  adminGetOptional.mockReset()
  redirect.mockClear()
  revalidatePath.mockClear()
})

describe("saveProductSellPrices", () => {
  it("sets every level to its recommended split", async () => {
    mockFetches()
    put.mockResolvedValueOnce({ ok: true })

    await expect(saveProductSellPrices(form({ id: "p1" }))).rejects.toThrow(
      "redirect:/management/products/p1?ok=sell-prices",
    )

    expect(put).toHaveBeenCalledWith("/api/admin/products/p1/sell-prices", {
      prices: [
        { levelKey: "base", reservePercent: 120, profitPercent: 2220, currency: "USD" },
        { levelKey: "vip", reservePercent: 100, profitPercent: 900, currency: "USD" },
      ],
    })
    expect(revalidatePath).toHaveBeenCalledWith("/management/products/p1")
  })

  it("keeps a signed recommended reserve", async () => {
    const negative = {
      ...pricingView,
      tiers: [
        {
          ...pricingView.tiers[0],
          recommended: { costValue: 1000, reserveValue: -50, markupValue: 150, priceValue: 1100, reservePercent: -500, profitPercent: 1500 },
        },
      ],
    }
    mockFetches({ pricing: negative as unknown })
    put.mockResolvedValueOnce({ ok: true })

    await expect(saveProductSellPrices(form({ id: "p1" }))).rejects.toThrow(
      "redirect:/management/products/p1?ok=sell-prices",
    )

    const body = put.mock.calls[0][1] as { prices: Array<Record<string, number | string>> }
    expect(body.prices[0]).toEqual({ levelKey: "base", reservePercent: -500, profitPercent: 1500, currency: "USD" })
  })

  it("redirects with error and does not PUT when the pricing view cannot be loaded", async () => {
    mockFetches({ pricing: null })

    await expect(saveProductSellPrices(form({ id: "p1" }))).rejects.toThrow(
      "redirect:/management/products/p1?error=sell-prices",
    )
    expect(put).not.toHaveBeenCalled()
  })

  it("redirects to login on 401", async () => {
    mockFetches()
    put.mockRejectedValueOnce(new ApiError(401, "unauthorized"))

    await expect(saveProductSellPrices(form({ id: "p1" }))).rejects.toThrow("redirect:/management/login")
  })
})

describe("saveProductSellPrice", () => {
  const payload = { levelKey: "vip", costValue: 1000, reserveValue: 55, profitValue: 145, priceValue: 1200 }

  it("merges the submitted level with confirmed prices for the other levels", async () => {
    mockFetches()
    put.mockResolvedValueOnce({ ok: true })

    await expect(saveProductSellPrice("p1", payload)).rejects.toThrow(
      "redirect:/management/products/p1?ok=sell-prices",
    )

    expect(put).toHaveBeenCalledWith("/api/admin/products/p1/sell-prices", {
      prices: [
        { levelKey: "base", reservePercent: 200, profitPercent: 2140, currency: "USD" },
        { levelKey: "vip", reservePercent: 550, profitPercent: 1450, currency: "USD" },
      ],
    })
  })

  it("confirms the first level when no sell prices exist yet", async () => {
    mockFetches({ sellPrices: null })
    put.mockResolvedValueOnce({ ok: true })

    await expect(saveProductSellPrice("p1", payload)).rejects.toThrow(
      "redirect:/management/products/p1?ok=sell-prices",
    )

    expect(put).toHaveBeenCalledWith("/api/admin/products/p1/sell-prices", {
      prices: [
        { levelKey: "vip", reservePercent: 550, profitPercent: 1450, currency: "USD" },
      ],
    })
  })

  it("accepts a negative reserve", async () => {
    mockFetches({ sellPrices: null })
    put.mockResolvedValueOnce({ ok: true })

    await expect(
      saveProductSellPrice("p1", { ...payload, reserveValue: -25, priceValue: 1120 }),
    ).rejects.toThrow("redirect:/management/products/p1?ok=sell-prices")

    const body = put.mock.calls[0][1] as { prices: Array<Record<string, number | string>> }
    expect(body.prices[0]).toEqual({ levelKey: "vip", reservePercent: -250, profitPercent: 1450, currency: "USD" })
  })

  it("redirects with sell-price-cost-stale and does not PUT when the cost changed", async () => {
    mockFetches()

    await expect(saveProductSellPrice("p1", { ...payload, costValue: 999 })).rejects.toThrow(
      "redirect:/management/products/p1?error=sell-price-cost-stale",
    )

    expect(adminGetOptional).toHaveBeenCalledWith("/api/admin/products/p1/pricing")
    expect(adminGetOptional).toHaveBeenCalledWith("/api/admin/products/p1/sell-prices")
    expect(put).not.toHaveBeenCalled()
  })

  it("redirects with error when the level is not a tier of the pricing view", async () => {
    mockFetches()

    await expect(saveProductSellPrice("p1", { ...payload, levelKey: "nope" })).rejects.toThrow(
      "redirect:/management/products/p1?error=sell-prices",
    )
    expect(put).not.toHaveBeenCalled()
  })

  it("redirects with error and does not PUT when the pricing view cannot be loaded", async () => {
    mockFetches({ pricing: null })

    await expect(saveProductSellPrice("p1", payload)).rejects.toThrow(
      "redirect:/management/products/p1?error=sell-prices",
    )
    expect(put).not.toHaveBeenCalled()
  })

  it("redirects with error when the PUT fails", async () => {
    mockFetches()
    put.mockRejectedValueOnce(new ApiError(400, "invalid"))

    await expect(saveProductSellPrice("p1", payload)).rejects.toThrow(
      "redirect:/management/products/p1?error=sell-prices",
    )
  })
})
