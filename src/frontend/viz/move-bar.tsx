import { formatPercent, formatSignedPercent } from "@/frontend/format"
import { VIZ_TONE } from "./types"

export type MoveBarProps = {
  movePercent: number | null
  capPercent: number
  capped?: boolean
  ariaLabel?: string
  unitLabel?: string
}

const CAPPED_LABEL = "مثبت عند الحد"

export default function MoveBar({
  movePercent,
  capPercent,
  capped = false,
  ariaLabel,
  unitLabel,
}: MoveBarProps) {
  const capDenominator = Math.max(capPercent, 1)
  const fillPct = movePercent === null ? 0 : Math.min(Math.abs(movePercent) / capDenominator, 1) * 50
  const isNegative = movePercent !== null && movePercent < 0
  const isPositive = movePercent !== null && movePercent > 0

  const defaultAriaLabel =
    movePercent === null
      ? `شريط الحركة: مفيش حركة متاحة، والحد ${formatPercent(capPercent)}.`
      : `شريط الحركة: ${formatSignedPercent(movePercent)} ضمن حد ${formatPercent(capPercent)}${capped ? "، مثبت عند الحد" : ""}.`
  const resolvedAriaLabel = ariaLabel ?? defaultAriaLabel
  const moveDisplay = movePercent === null ? "—" : formatSignedPercent(movePercent)
  const capDisplay = formatPercent(capPercent)

  return (
    <div role="img" aria-label={resolvedAriaLabel}>
      <div className="viz-track" dir="ltr" data-testid="move-track">
        <span className="viz-center" aria-hidden="true" />
        {fillPct > 0 ? (
          <span
            className="viz-fill"
            data-testid="move-fill"
            style={
              isNegative
                ? {
                    left: `${50 - fillPct}%`,
                    width: `${fillPct}%`,
                    backgroundColor: VIZ_TONE.danger,
                  }
                : {
                    left: "50%",
                    width: `${fillPct}%`,
                    backgroundColor: VIZ_TONE.jade,
                  }
            }
          />
        ) : null}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="num text-sm font-bold text-ink" dir="ltr">
          {moveDisplay}
        </span>
        <span className="text-sm text-muted">
          الحد{" "}
          <span className="num" dir="ltr">
            {capDisplay}
          </span>
        </span>
        {unitLabel ? <span className="text-sm text-muted">{unitLabel}</span> : null}
        {capped ? (
          <span className="badge border-gold/40 bg-gold/15 text-ink" data-testid="move-capped">
            {CAPPED_LABEL}
          </span>
        ) : null}
        <span className="sr-only">
          {isPositive ? "حركة موجبة" : isNegative ? "حركة سالبة" : movePercent === 0 ? "بدون حركة" : "مفيش حركة"}
        </span>
      </div>
    </div>
  )
}
