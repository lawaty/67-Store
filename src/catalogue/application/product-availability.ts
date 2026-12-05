/**
 * Computes admin product buyability from sellable treasury USDT and product state.
 * Uses sellable funds only; pending funding is excluded by the snapshot source.
 */
export type ProductAvailabilityInput = {
  readonly active: boolean
  readonly costValue: number
  readonly sellableUsdtValue: number | null
}

export type ProductAvailability = {
  readonly buyable: boolean
  readonly fundingGapValue: number
  readonly unavailableReason: "inactive" | "insufficient_funds" | "unknown_balance" | null
}

export function productAvailability(input: ProductAvailabilityInput): ProductAvailability {
  if (!input.active) {
    return { buyable: false, fundingGapValue: 0, unavailableReason: "inactive" }
  }
  if (input.sellableUsdtValue === null) {
    return { buyable: false, fundingGapValue: 0, unavailableReason: "unknown_balance" }
  }
  if (input.costValue <= input.sellableUsdtValue) {
    return { buyable: true, fundingGapValue: 0, unavailableReason: null }
  }
  return {
    buyable: false,
    fundingGapValue: input.costValue - input.sellableUsdtValue,
    unavailableReason: "insufficient_funds",
  }
}
