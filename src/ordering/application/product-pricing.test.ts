import { describe, expect, it } from "vitest"
import {
  DEFAULT_PRODUCT_PRICING,
  productPricing,
  type ProductPricing,
} from "../domain/product-pricing"
import type { ProductPricingRepository } from "../ports/product-pricing-repository"
import { readProductPricing, saveProductPricing } from "./product-pricing"

class InMemoryProductPricingRepository implements ProductPricingRepository {
  readonly store = new Map<string, ProductPricing>()

  async get(productId: string): Promise<ProductPricing | null> {
    return this.store.get(productId) ?? null
  }

  async set(productId: string, pricing: ProductPricing): Promise<void> {
    this.store.set(productId, pricing)
  }
}

describe("readProductPricing", () => {
  it("returns DEFAULT_PRODUCT_PRICING for absent product", async () => {
    const repo = new InMemoryProductPricingRepository()
    const result = await readProductPricing(repo, "p1")
    expect(result).toEqual(DEFAULT_PRODUCT_PRICING)
  })

  it("returns stored value unchanged", async () => {
    const repo = new InMemoryProductPricingRepository()
    const stored = productPricing({ markupMultiplierPercent: 12000, markupAdjustmentPercent: 100 })
    repo.store.set("p1", stored)
    const result = await readProductPricing(repo, "p1")
    expect(result).toBe(stored)
  })

  it("throws RangeError for blank/whitespace productId", async () => {
    const repo = new InMemoryProductPricingRepository()
    await expect(readProductPricing(repo, "")).rejects.toThrow(RangeError)
    await expect(readProductPricing(repo, "   ")).rejects.toThrow(RangeError)
  })
})

describe("saveProductPricing", () => {
  it("save then read returns the saved value", async () => {
    const repo = new InMemoryProductPricingRepository()
    const pricing = productPricing({ markupMultiplierPercent: 11000, markupAdjustmentPercent: -50 })
    await saveProductPricing(repo, "p1", pricing)
    const result = await readProductPricing(repo, "p1")
    expect(result).toEqual(pricing)
  })

  it("throws RangeError for blank/whitespace productId", async () => {
    const repo = new InMemoryProductPricingRepository()
    const pricing = productPricing()
    await expect(saveProductPricing(repo, "", pricing)).rejects.toThrow(RangeError)
    await expect(saveProductPricing(repo, "   ", pricing)).rejects.toThrow(RangeError)
  })

  it("rejects invalid formula and leaves repository unchanged", async () => {
    const repo = new InMemoryProductPricingRepository()
    const invalid = { ...DEFAULT_PRODUCT_PRICING, markupMultiplierPercent: 1000 } as ProductPricing
    await expect(saveProductPricing(repo, "p1", invalid)).rejects.toThrow(RangeError)
    expect(repo.store.has("p1")).toBe(false)
  })


})
