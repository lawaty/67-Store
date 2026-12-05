import { DEFAULT_PRODUCT_PRICING, productPricing, type ProductPricing } from "../domain/product-pricing"
import type { ProductPricingRepository } from "../ports/product-pricing-repository"

function assertProductId(productId: string): void {
  if (typeof productId !== "string" || productId.trim().length === 0) {
    throw new RangeError()
  }
}

/** The stored formula for a product, or the default formula when none has been stored. */
export async function readProductPricing(
  repository: ProductPricingRepository,
  productId: string,
): Promise<ProductPricing> {
  assertProductId(productId)
  const stored = await repository.get(productId)
  return stored ?? DEFAULT_PRODUCT_PRICING
}

/** Validates and stores the formula for a product. */
export async function saveProductPricing(
  repository: ProductPricingRepository,
  productId: string,
  pricing: ProductPricing,
): Promise<void> {
  assertProductId(productId)
  const validated = productPricing({
    markupMultiplierPercent: pricing.markupMultiplierPercent,
    markupAdjustmentPercent: pricing.markupAdjustmentPercent,
    guardExempt: pricing.guardExempt,
  })
  await repository.set(productId, validated)
}
