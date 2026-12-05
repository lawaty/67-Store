import type { AdminCostWindowDto } from "@/api/contracts/admin"

export type CostWindowRow = AdminCostWindowDto

export function costWindowView(windows: readonly AdminCostWindowDto[]): {
  currentValue: number | null
  minValue: number | null
  avgValue: number | null
  maxValue: number | null
  rows: readonly CostWindowRow[]
  currentWindow: AdminCostWindowDto | null
} {
  if (windows.length === 0) {
    return { currentValue: null, minValue: null, avgValue: null, maxValue: null, rows: [], currentWindow: null }
  }

  const rows = [...windows].reverse()

  let minValue = windows[0]!.minValue
  let maxValue = windows[0]!.maxValue
  let sum = 0
  for (const w of windows) {
    if (w.minValue < minValue) minValue = w.minValue
    if (w.maxValue > maxValue) maxValue = w.maxValue
    sum += w.avgValue
  }
  const avgValue = Math.round(sum / windows.length)
  const currentWindow = windows[windows.length - 1]!
  const currentValue = currentWindow.currentValue

  return { currentValue, minValue, avgValue, maxValue, rows, currentWindow }
}
