import type { ChartDataset } from "./types"

export type ChartLegendProps = {
  readonly datasets: readonly ChartDataset[]
  readonly hiddenIds?: ReadonlySet<string>
  readonly onToggle: (id: string) => void
}

export function ChartLegend({ datasets, hiddenIds, onToggle }: ChartLegendProps) {
  return (
    <div className="chart-legend flex flex-wrap items-center gap-2" role="group" aria-label="وسيلة الإيضاح">
      {datasets.map((dataset) => {
        const hidden = hiddenIds?.has(dataset.id) ?? false
        return (
          <button
            key={dataset.id}
            type="button"
            aria-pressed={!hidden}
            data-testid={`chart-legend-${dataset.id}`}
            onClick={() => onToggle(dataset.id)}
            className={hidden ? "opacity-40" : undefined}
            style={{ color: hidden ? undefined : dataset.color }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-block",
                width: 10,
                height: 10,
                borderRadius: 2,
                backgroundColor: dataset.color,
                marginInlineEnd: 6,
              }}
            />
            {dataset.label}
          </button>
        )
      })}
    </div>
  )
}
