import type { SettingsRepository } from "@/shared/settings-repository"
import { parseProductPricing, serializeProductPricing, type ProductPricingRepository } from "@/ordering"

export const PRODUCT_PRICING_KEY_PREFIX = "product:pricing:"

export function productPricingKey(productId: string): string {
  const trimmed = productId.trim()
  if (trimmed === "") {
    throw new RangeError()
  }
  return `${PRODUCT_PRICING_KEY_PREFIX}${trimmed}`
}

export function createSettingsProductPricingRepository(
  settings: SettingsRepository,
): ProductPricingRepository {
  return {
    async get(productId: string) {
      const key = productPricingKey(productId)
      const raw = await settings.get(key)
      if (raw === null) {
        return null
      }
      return parseProductPricing(raw)
    },
    async set(productId: string, pricing) {
      const key = productPricingKey(productId)
      await settings.set(key, serializeProductPricing(pricing))
    },
  }
}
