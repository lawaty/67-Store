import { restateCost, type Order } from "@/ordering"

export function resolveCostToConsumeUsdtValue(
  distributorPriceUsdtValue: number | null | undefined,
  catalogueCostUsdtValue: number | null | undefined,
): number | null {
  if (catalogueCostUsdtValue == null) return null
  const accepted =
    typeof distributorPriceUsdtValue === "number" &&
    Number.isFinite(distributorPriceUsdtValue) &&
    Number.isSafeInteger(distributorPriceUsdtValue) &&
    distributorPriceUsdtValue > 0 &&
    Number.isFinite(catalogueCostUsdtValue) &&
    Number.isSafeInteger(catalogueCostUsdtValue) &&
    catalogueCostUsdtValue > 0 &&
    Math.abs(distributorPriceUsdtValue - catalogueCostUsdtValue) <= Math.max(50, Math.floor(catalogueCostUsdtValue * 0.10))
  return accepted ? distributorPriceUsdtValue : catalogueCostUsdtValue
}

/**
 * Applies the distributor's actual debit to the order's financial snapshot.
 * Returns the order unchanged when the cost already matches, or when the
 * margin would be negative.
 */
export function applyActualCost(order: Order, costUsdtValue: number, basisEgpValue: number): Order {
  const costValue = costUsdtValue
  const cogs = basisEgpValue
  const tradingMarginValue = order.price.value - costValue
  if (tradingMarginValue < 0) return order
  if (costValue === order.costValue && cogs === order.cogsEgpValue && costUsdtValue === (order.costUsdtValue ?? null)) return order
  return restateCost(order, {
    costValue,
    costUsdtValue,
    cogsEgpValue: cogs,
    tradingMarginValue,
  })
}
