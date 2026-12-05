import { describe, expect, it, vi } from "vitest"
import { money } from "@/shared/money"
import { DEFAULT_PRODUCT_PRICING, markup, productPricing } from "@/ordering"
import { priceProduct, priceWithPricing } from "./pricing"
import { readEgpRate } from "@/treasury"
import { readCoinValue } from "@/treasury"
import type { SettingsRepository } from "@/shared/settings-repository"
import type { Product } from "@/catalogue"

describe("priceProduct", () => {
  it("applies default 2000bp markup to USD cost", () => {
    const cost = money(10000, "USD")
    const result = priceProduct(cost, markup(2000), 48.5, 100)
    expect(result.price).toEqual(money(12000, "USD"))
  })

  it("converts USD to EGP at rate 48.5", () => {
    const cost = money(10000, "USD")
    const result = priceProduct(cost, markup(2000), 48.5, 100)
    expect(result.egp).toEqual(money(582000, "EGP"))
  })

  it("calculates coins from USD price at coin index value", () => {
    const cost = money(10000, "USD")
    const result = priceProduct(cost, markup(2000), 48.5, 100)
    expect(result.coins).toBe(12)
  })

  it("returns cost when markup is zero", () => {
    const cost = money(10000, "USD")
    const result = priceProduct(cost, markup(0), 48.5, 100)
    expect(result.price).toEqual(cost)
  })

  it("reads egp rate and coin value value from settings dependencies", async () => {
    const mockSettings: SettingsRepository = {
      get: vi.fn(async (key: string) => (key === "egp_rate" ? "48.5" : key === "coin:index_micro" ? "1000000" : null)),
      set: vi.fn(async () => {}),
      delete: vi.fn(async () => {}),
      all: vi.fn(async () => ({})),
    }
    const cost = money(10000, "USD")
    const rate = await readEgpRate(mockSettings)
    const coinValue = await readCoinValue(mockSettings)
    const result = priceProduct(cost, markup(2000), rate, coinValue)
    expect(result.coins).toBe(1200)
    expect(result.egp).toEqual(money(582000, "EGP"))
  })

  it("charges 100x coins at the re-denominated base (1 cent per coin)", () => {
    const cost = money(10000, "USD")
    const atOldBase = priceProduct(cost, markup(2000), 48.5, 100)
    const atNewBase = priceProduct(cost, markup(2000), 48.5, 1)
    expect(atOldBase.price).toEqual(money(12000, "USD"))
    expect(atOldBase.coins).toBe(12)
    expect(atNewBase.coins).toBe(1200)
    expect(atNewBase.coins).toBe(atOldBase.coins * 100)
  })
})

describe("priceWithPricing", () => {
  const baseProduct: Product = {
    id: "p1",
    distributorId: "d1",
    name: "Test",
    cost: money(10000, "USD"),
    game: "g1",
  }

  it("with default formula, guardPercent 0, maxEffectivePercent 10000 matches priceProduct", () => {
    const resolvedPercent = 2000
    const egpRate = 48.5
    const coinValue = 100
    const expected = priceProduct(baseProduct.cost, markup(resolvedPercent), egpRate, coinValue, baseProduct.costValue)
    const result = priceWithPricing({
      product: baseProduct,
      resolvedPercent,
      markupLayer: "base",
      formula: DEFAULT_PRODUCT_PRICING,
      guardPercent: 0,
      maxEffectivePercent: 10000,
      egpRate,
      coinValue,
    })
    expect(result.price).toEqual(expected.price)
    expect(result.egp).toEqual(expected.egp)
    expect(result.coins).toBe(expected.coins)
  })

  it("tuned formula (multiplier 12000) makes price higher than default-formula price for same resolvedPercent", () => {
    const input = {
      product: baseProduct,
      resolvedPercent: 2000,
      markupLayer: "base" as const,
      guardPercent: 0,
      maxEffectivePercent: 10000,
      egpRate: 48.5,
      coinValue: 100,
    }
    const defaultResult = priceWithPricing({ ...input, formula: DEFAULT_PRODUCT_PRICING })
    const tunedResult = priceWithPricing({
      ...input,
      formula: productPricing({ markupMultiplierPercent: 12000 }),
    })
    expect(tunedResult.price.value).toBeGreaterThan(defaultResult.price.value)
  })

  it("positive guardPercent raises the price and trace.guardSurchargeValue is positive", () => {
    const defaultResult = priceWithPricing({
      product: baseProduct,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: DEFAULT_PRODUCT_PRICING,
      guardPercent: 0,
      maxEffectivePercent: 10000,
      egpRate: 48.5,
      coinValue: 100,
    })
    const guardedResult = priceWithPricing({
      product: baseProduct,
      resolvedPercent: 2000,
      markupLayer: "base",
      formula: DEFAULT_PRODUCT_PRICING,
      guardPercent: 500,
      maxEffectivePercent: 10000,
      egpRate: 48.5,
      coinValue: 100,
    })
    expect(guardedResult.price.value).toBeGreaterThan(defaultResult.price.value)
    expect(guardedResult.trace.guardSurchargeValue).toBeGreaterThan(0)
  })



  it("trace.markupLayer and trace.inputs.markupLayer reflect the passed layer", () => {
    const result = priceWithPricing({
      product: baseProduct,
      resolvedPercent: 2000,
      markupLayer: "vip",
      formula: DEFAULT_PRODUCT_PRICING,
      guardPercent: 0,
      maxEffectivePercent: 10000,
      egpRate: 48.5,
      coinValue: 100,
    })
    expect(result.trace.inputs.markupLayer).toBe("vip")
    expect(result.trace.steps[0]).toMatchObject({ factor: "resolved_markup", source: "vip" })
  })

  it("coinsForUsdValue throws RangeError when coinValue is 0 (safe positive required)", () => {
    expect(() =>
      priceWithPricing({
        product: baseProduct,
        resolvedPercent: 2000,
        markupLayer: "base",
        formula: DEFAULT_PRODUCT_PRICING,
        guardPercent: 0,
        maxEffectivePercent: 10000,
        egpRate: 48.5,
        coinValue: 0,
      }),
    ).toThrow(RangeError)
  })
})
