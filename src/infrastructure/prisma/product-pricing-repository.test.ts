import { describe, expect, it } from "vitest"
import type { SettingsRepository } from "@/shared/settings-repository"
import {
  createSettingsProductPricingRepository,
  PRODUCT_PRICING_KEY_PREFIX,
  productPricingKey,
} from "./product-pricing-repository"
import { DEFAULT_PRODUCT_PRICING, productPricing } from "@/ordering"

function createInMemorySettings(): SettingsRepository & { store: Map<string, string> } {
  const store = new Map<string, string>()
  return {
    store,
    get: async (key: string) => (store.has(key) ? store.get(key)! : null),
    set: async (key: string, value: string) => {
      store.set(key, value)
    },
    delete: async (key: string) => {
      store.delete(key)
    },
    all: async () => Object.fromEntries(store.entries()),
  }
}

describe("productPricingKey", () => {
  it("formats key with prefix", () => {
    expect(productPricingKey("prod_1")).toBe(`${PRODUCT_PRICING_KEY_PREFIX}prod_1`)
  })

  it("throws RangeError for blank product id after trim", () => {
    expect(() => productPricingKey("   ")).toThrow(RangeError)
    expect(() => productPricingKey("")).toThrow(RangeError)
  })
})

describe("createSettingsProductPricingRepository", () => {
  it("absent key returns null", async () => {
    const settings = createInMemorySettings()
    const repo = createSettingsProductPricingRepository(settings)
    await expect(repo.get("missing")).resolves.toBeNull()
  })

  it("set then get round-trips a tuned formula", async () => {
    const settings = createInMemorySettings()
    const repo = createSettingsProductPricingRepository(settings)
    const pricing = productPricing({
      markupMultiplierPercent: 12000,
      markupAdjustmentPercent: 250,
    })
    await repo.set("prod_1", pricing)
    await expect(repo.get("prod_1")).resolves.toEqual(pricing)
  })

  it("guard-exempt formula round-trips", async () => {
    const settings = createInMemorySettings()
    const repo = createSettingsProductPricingRepository(settings)
    const pricing = productPricing({
      markupMultiplierPercent: 11000,
      markupAdjustmentPercent: -100,
      guardExempt: true,
    })
    expect(pricing.guardExempt).toBe(true)
    await repo.set("prod_guard_exempt", pricing)
    await expect(repo.get("prod_guard_exempt")).resolves.toEqual(pricing)
  })

  it("stored garbage string under the key returns default formula rather than throwing", async () => {
    const settings = createInMemorySettings()
    const repo = createSettingsProductPricingRepository(settings)
    const key = productPricingKey("prod_bad")
    await settings.set(key, "not-json")
    await expect(repo.get("prod_bad")).resolves.toEqual(DEFAULT_PRODUCT_PRICING)
  })
})
