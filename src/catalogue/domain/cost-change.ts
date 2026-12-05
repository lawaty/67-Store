import { PERCENT_SCALE } from "@/shared/percent"

export type CostChange = {
  readonly basis: "raw" | "rounded"
  readonly percent: number
  readonly deltaValue: number | null
}

export function costChange(
  current: { amountValue: number | null; costValue: number },
  previous: { amountValue: number | null; costValue: number } | undefined,
): CostChange | null {
  if (previous === undefined) {
    return null
  }

  const useRaw = current.amountValue !== null && previous.amountValue !== null
  const currentValue = useRaw ? current.amountValue! : current.costValue
  const previousValue = useRaw ? previous.amountValue! : previous.costValue

  if (previousValue <= 0) {
    return null
  }

  return {
    basis: useRaw ? "raw" : "rounded",
    percent: Math.round(((currentValue - previousValue) * PERCENT_SCALE) / previousValue),
    deltaValue: currentValue - previousValue,
  }
}
