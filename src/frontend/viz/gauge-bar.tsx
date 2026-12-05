import { VIZ_TONE } from "./types"

export type GaugeBarProps = {
  readonly value: number
  readonly max: number
  readonly label: string
  readonly maxLabel?: string
  readonly formatValue: (value: number) => string
  readonly emptyLabel?: string
  readonly overLabel?: string
  readonly ariaLabel?: string
}

const DEFAULT_EMPTY_LABEL = "مفيش بيانات لعرضها"
const DEFAULT_OVER_LABEL = "فوق السقف"

export default function GaugeBar({
  value,
  max,
  label,
  maxLabel,
  formatValue,
  emptyLabel = DEFAULT_EMPTY_LABEL,
  overLabel = DEFAULT_OVER_LABEL,
  ariaLabel,
}: GaugeBarProps) {
  if (!(max > 0)) {
    return (
      <div data-testid="gauge-bar">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-muted">{label}</span>
          <span className="num text-sm font-bold text-ink" dir="ltr">
            —
          </span>
        </div>
        <p className="mt-1 text-xs text-muted">{emptyLabel}</p>
      </div>
    )
  }

  const percent = (value / max) * 100
  const clampedPercent = Math.min(Math.max(percent, 0), 100)
  const clamped = clampedPercent
  const over = value > max

  const valuetext = `${formatValue(value)} من ${formatValue(max)}${over ? ` (${overLabel})` : ""}`
  const defaultAriaLabel = `مقياس ${label}: ${formatValue(value)} من ${maxLabel ?? "الحد الأقصى"} ${formatValue(max)}${over ? `، ${overLabel}` : ""}`
  const resolvedAriaLabel = ariaLabel ?? defaultAriaLabel

  return (
    <div data-testid="gauge-bar">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label}</span>
        <span className="num text-sm font-bold text-ink" dir="ltr">
          {formatValue(value)}
        </span>
        {over ? (
          <span data-testid="gauge-bar-over" className="badge border-danger/40 bg-danger/10 text-danger">
            {overLabel}
          </span>
        ) : null}
      </div>
      {maxLabel ? (
        <p className="mt-1 text-xs text-muted">
          {maxLabel}:{" "}
          <span className="num" dir="ltr">
            {formatValue(max)}
          </span>
        </p>
      ) : null}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={Math.max(100, Math.ceil(percent))}
        aria-valuenow={percent}
        aria-valuetext={valuetext}
        aria-label={resolvedAriaLabel}
        data-testid="gauge-bar-track"
        className="coverage-bar mt-2"
      >
        <div
          data-testid="gauge-bar-fill"
          className="coverage-bar-fill"
          style={{ width: `${clamped}%`, background: over ? VIZ_TONE.danger : VIZ_TONE.jade }}
        />
      </div>
    </div>
  )
}
