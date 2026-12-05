import type { ProductPricing } from "../domain/product-pricing"

export type ProductPricingRepository = {
  /** Returns the stored formula, or null when the product has never been tuned. */
  get(productId: string): Promise<ProductPricing | null>
  /** Upserts the formula for a product. */
  set(productId: string, pricing: ProductPricing): Promise<void>
}
