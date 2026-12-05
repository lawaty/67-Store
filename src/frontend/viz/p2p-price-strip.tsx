"use client"

import { useEffect, useRef, useState } from "react"
import { formatMinor } from "@/frontend/format"
import { assignLabelRows } from "./label-rows"
import { VIZ_TONE, type VizTone } from "./types"

export type P2pRange = {
  readonly minEgpPerUsdtValue: number
  readonly avgEgpPerUsdtValue: number
  readonly maxEgpPerUsdtValue: number
  readonly adCount: number
  readonly stdDevEgpPerUsdtValue?: number | null
  readonly outlierCount?: number
}

export type P2pPriceStripProps = {
  range: P2pRange | null
  currentEgpPerUsdtValue?: number | null
  emptyLabel?: string
  ariaLabel?: string
}

const DEFAULT_EMPTY_LABEL = "نطاق عروض P2P مش متاح"

const LABEL_TOP_PX = 18
const LABEL_ROW_STEP_PX = 18
const LABEL_GAP_PX = 8
const TRACK_MARGIN_BASE_PX = 20

function formatEgp(value: number): string {
  return `${formatMinor(value, "EGP")} ج.م`
}

export default function P2pPriceStrip({
  range,
  currentEgpPerUsdtValue = null,
  emptyLabel = DEFAULT_EMPTY_LABEL,
  ariaLabel,
}: P2pPriceStripProps) {
  const hasCurrent = currentEgpPerUsdtValue != null

  const points: Array<{
    kind: "min" | "avg" | "max" | "current"
    label: string
    value: number
    tone: VizTone
  }> =
    range === null
      ? []
      : [
          {
            kind: "min",
            label: "الحد الأدنى",
            value: range.minEgpPerUsdtValue,
            tone: "sky",
          },
          {
            kind: "avg",
            label: "المتوسط",
            value: range.avgEgpPerUsdtValue,
            tone: "ember",
          },
          {
            kind: "max",
            label: "الحد الأعلى",
            value: range.maxEgpPerUsdtValue,
            tone: "jade",
          },
        ]
  if (range !== null && hasCurrent) {
    points.push({
      kind: "current",
      label: "الحالي",
      value: currentEgpPerUsdtValue,
      tone: "gold",
    })
  }

  const extentValues =
    range === null
      ? [0]
      : [
          range.minEgpPerUsdtValue,
          range.maxEgpPerUsdtValue,
          ...(hasCurrent ? [currentEgpPerUsdtValue] : []),
        ]
  const min = Math.min(...extentValues)
  const max = Math.max(...extentValues)
  const hasDistinct = min !== max
  const pad = hasDistinct
    ? Math.max(1, Math.round((max - min) * 0.12))
    : Math.max(1, Math.round(Math.abs(max) * 0.01))
  const scaleMin = min - pad
  const scaleMax = max + pad

  function position(v: number): number {
    return ((v - scaleMin) / (scaleMax - scaleMin)) * 100
  }

  const trackRef = useRef<HTMLDivElement>(null)
  const labelRefs = useRef<Array<HTMLSpanElement | null>>([])
  const [labelRows, setLabelRows] = useState<number[]>([])

  const valuesKey = points.map((point) => point.value).join("|")

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const recompute = () => {
      const trackWidth = track.getBoundingClientRect().width
      const widths = labelRefs.current
        .slice(0, points.length)
        .map((element) => (element ? element.getBoundingClientRect().width : 0))

      if (trackWidth <= 0 || widths.length === 0 || widths.some((width) => width <= 0)) {
        setLabelRows((previous) => (previous.length === 0 ? previous : []))
        return
      }

      const labelWidth = Math.max(...widths)
      const nextRows = assignLabelRows(
        points.map((point, index) => ({
          index,
          center: (position(point.value) / 100) * trackWidth,
          width: labelWidth,
        })),
        LABEL_GAP_PX,
      )

      setLabelRows((previous) =>
        previous.length === nextRows.length &&
        previous.every((row, index) => row === nextRows[index])
          ? previous
          : nextRows,
      )
    }

    recompute()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(recompute)
    observer.observe(track)
    return () => observer.disconnect()
    // valuesKey changes whenever the point values (and therefore positions) change.
  }, [valuesKey])

  if (range === null) {
    if (hasCurrent) {
      const currentLabel = `الحالي: ${formatEgp(currentEgpPerUsdtValue)}`
      return (
        <div data-testid="p2p-price-strip" aria-label={ariaLabel ?? currentLabel}>
          <div className="flex min-w-0 flex-col gap-3">
            <p className="text-sm text-ink">
              <span className="text-muted">الحالي: </span>
              <span data-testid="p2p-value-current" className="num" dir="ltr">
                {formatEgp(currentEgpPerUsdtValue)}
              </span>
            </p>
          </div>
        </div>
      )
    }
    return (
      <div data-testid="p2p-price-strip" aria-label={ariaLabel}>
        <p className="text-sm text-muted">{emptyLabel}</p>
      </div>
    )
  }

  const baseSentence = `${points
    .map((p) => `${p.label} ${formatEgp(p.value)}`)
    .join("، ")}.`
  const stdDevSuffix =
    range.stdDevEgpPerUsdtValue != null
      ? ` الانحراف المعياري ${formatEgp(range.stdDevEgpPerUsdtValue)}.`
      : ""
  const sentence = `${baseSentence} عدد العروض ${range.adCount}. مستبعد ${range.outlierCount ?? 0}.${stdDevSuffix}`

  const highestRow = labelRows.reduce((highest, row) => Math.max(highest, row), 0)
  const trackMarginTop = TRACK_MARGIN_BASE_PX + highestRow * LABEL_ROW_STEP_PX

  return (
    <div data-testid="p2p-price-strip" aria-label={ariaLabel}>
      <div className="flex min-w-0 flex-col gap-3">
        <div
          ref={trackRef}
          role="img"
          aria-label={sentence}
          title={sentence}
          dir="ltr"
          data-testid="p2p-track"
          className="p2p-scale-track"
          style={{ marginTop: `${trackMarginTop}px` }}
        >
          <div className="p2p-scale-line" aria-hidden="true" />
          {points.map((point) => {
            const label = `${point.label}: ${formatEgp(point.value)}`
            return (
              <span
                key={point.kind}
                data-testid="p2p-marker"
                data-kind={point.kind}
                data-tooltip={label}
                title={label}
                aria-label={label}
                tabIndex={0}
                className="viz-point viz-dot"
                style={{
                  left: `${position(point.value)}%`,
                  backgroundColor: VIZ_TONE[point.tone],
                }}
              />
            )
          })}
          {points.map((point, index) => (
            <span
              key={`value-${point.kind}`}
              ref={(element) => {
                labelRefs.current[index] = element
              }}
              data-testid={`p2p-value-${point.kind}`}
              className="p2p-value num"
              style={{
                left: `${position(point.value)}%`,
                top: `${-(LABEL_TOP_PX + (labelRows[index] ?? 0) * LABEL_ROW_STEP_PX)}px`,
              }}
            >
              {formatMinor(point.value, "EGP")}
            </span>
          ))}
        </div>
        <p
          data-testid="p2p-offer-count"
          className="text-xs text-muted"
          title="عدد عروض P2P في العينة التي حُسب منها النطاق"
        >
          عدد العروض: <span className="num" dir="ltr">{range.adCount}</span>
          {range.stdDevEgpPerUsdtValue != null ? (
            <>
              {" · الانحراف المعياري: "}
              <span className="num" dir="ltr">{formatEgp(range.stdDevEgpPerUsdtValue)}</span>
            </>
          ) : null}
          {" · مستبعد: "}
          <span className="num" dir="ltr">{range.outlierCount ?? 0}</span>
        </p>
      </div>
    </div>
  )
}
