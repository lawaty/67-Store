import type { CostChangeDto } from "@/api/contracts"

export type CostSummary = {
  readonly up: number
  readonly down: number
  readonly flat: number
  readonly changed: number
}

export function summarizeCostChanges(
  products: readonly { readonly change: CostChangeDto | null }[],
): CostSummary {
  let up = 0
  let down = 0
  let flat = 0

  for (const product of products) {
    if (product.change === null) continue
    const percent = product.change.percent
    if (percent > 0) up += 1
    else if (percent < 0) down += 1
    else flat += 1
  }

  return { up, down, flat, changed: up + down }
}
