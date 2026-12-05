export interface ChartPoint {
  readonly day: string
  readonly value: number
  /** 0-based index within the day for sub-daily (slot) series. */
  readonly slot?: number
  /** Display label for this point (e.g. "08-12 03:00"); used in tooltips. */
  readonly label?: string
}

/** Measured plot-area size (viewBox units), passed to tooltipFormat. */
export interface ChartPlotSize {
  readonly width: number
  readonly height: number
}

export interface ChartDataset {
  readonly id: string
  readonly label: string
  readonly color: string
  readonly kind?: "line" | "area" | "bars"
  readonly points: readonly ChartPoint[]
}
