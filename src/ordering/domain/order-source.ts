/**
 * Order source identifies where the order originated.
 */
export type OrderSource = "STOREFRONT" | "MANUAL";

export const ORDER_SOURCES: readonly OrderSource[] = ["STOREFRONT", "MANUAL"] as const;

export function isOrderSource(value: unknown): value is OrderSource {
  return value === "STOREFRONT" || value === "MANUAL";
}
