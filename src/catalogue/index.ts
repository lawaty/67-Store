/**
 * Publishes the catalogue module's public API across domain, ports, and
 * application layers for product sync, pricing, and storefront settings.
 */
export * from "./domain/product"
export * from "./domain/price-guard"
export * from "./domain/cost-change"
export * from "./domain/product-activity"
export * from "./ports/product-repository"
export * from "./ports/product-activity-repository"
export * from "./ports/catalogue-source"
export * from "./application/sync-catalogue"
export * from "./application/sync-games"
export * from "./application/price-check"
export * from "./application/product-availability"
export * from "./application/guard-settings"
export * from "./application/storefront-settings"
export { PRODUCT_COST_SERIES_KEY, createCatalogueSample } from "./application/sample-catalogue"
