"use client"

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import {
  areaPath,
  barRects,
  dayTicks,
  paddedExtent,
  plotHeight,
  plotWidth,
  scaleX,
  scaleY,
  sliceDayWindow,
  slotDayTicks,
  smoothPath,
  yAxisTicks,
  type ChartBox,
} from "./chart-geometry"
import type { ChartDataset, ChartPlotSize, ChartPoint } from "./types"

export type ChartAnnotation = {
  readonly value: number
  readonly label: string
  readonly dashed?: boolean
}

const DEFAULT_VB_W = 720
const DEFAULT_HEIGHT = 340
const PAD = { top: 22, right: 18, bottom: 36, left: 74 }
const CHART_TEXT_SIZE = 11

export type LineChartProps = {
  readonly datasets: readonly ChartDataset[]
  readonly windowDays: number
  readonly offsetDays: number
  readonly yFormat: (value: number) => string
  readonly tooltipFormat?: (dataset: ChartDataset, point: ChartPoint, plot: ChartPlotSize) => readonly string[]
  readonly ariaLabel: string
  readonly hiddenIds?: ReadonlySet<string>
  readonly emptyLabel?: string
  readonly height?: number
  readonly loading?: boolean
  readonly emptyNote?: ReactNode
  readonly annotations?: readonly ChartAnnotation[]
  readonly onPanBy?: (days: number) => void
  readonly dataDomain?: string
}

function clampIndex(value: number, max: number): number {
  if (max < 0) return 0
  return Math.max(0, Math.min(max, value))
}

export function LineChart({
  datasets,
  windowDays,
  offsetDays,
  yFormat,
  tooltipFormat,
  ariaLabel,
  hiddenIds,
  emptyLabel = "مفيش بيانات.",
  height = DEFAULT_HEIGHT,
  loading = false,
  emptyNote,
  annotations,
  onPanBy,
  dataDomain,
}: LineChartProps) {
  const [measuredWidth, setMeasuredWidth] = useState(DEFAULT_VB_W)
  const [svgEl, setSvgEl] = useState<SVGSVGElement | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{
    pointerId: number
    startClientX: number
    moved: boolean
  } | null>(null)
  const dragGroupRef = useRef<SVGGElement>(null)

  const VB_W = measuredWidth > 0 ? measuredWidth : DEFAULT_VB_W
  const VB_H = height

  useEffect(() => {
    if (!svgEl) return
    const apply = (width: number) => {
      if (Number.isFinite(width) && width > 0) setMeasuredWidth(width)
    }
    apply(svgEl.getBoundingClientRect().width)
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? svgEl.getBoundingClientRect().width
      apply(width)
    })
    observer.observe(svgEl)
    return () => observer.disconnect()
  }, [svgEl])

  useEffect(() => {
    setHoverIndex(null)
  }, [offsetDays, windowDays, datasets])

  const visibleDatasets = useMemo(
    () => datasets.filter((d) => !(hiddenIds?.has(d.id) ?? false)),
    [datasets, hiddenIds],
  )

  const windowed = useMemo(
    () =>
      visibleDatasets.map((d) => ({
        dataset: d,
        points: sliceDayWindow(d.points, offsetDays, windowDays),
      })),
    [visibleDatasets, offsetDays, windowDays],
  )

  const hasAnyPoints = datasets.some((d) => d.points.some((p) => Number.isFinite(p.value)))
  if (!loading && !hasAnyPoints && emptyNote == null) {
    return <p className="empty mt-3">{emptyLabel}</p>
  }

  const finiteWindowed = windowed.map((w) => ({
    dataset: w.dataset,
    points: w.points.filter((p) => Number.isFinite(p.value)),
  }))
  const count = Math.max(0, ...finiteWindowed.map((w) => w.points.length))
  const windowPointCount = Math.max(0, ...windowed.map((w) => w.points.length))
  const allValues: number[] = []
  for (const w of windowed) {
    for (const p of w.points) {
      if (Number.isFinite(p.value)) allValues.push(p.value)
    }
  }
  if (!loading && annotations) {
    for (const a of annotations) {
      if (Number.isFinite(a.value)) allValues.push(a.value)
    }
  }
  const extent = paddedExtent(allValues)
  const activeEmpty = count === 0 || extent === null
  const showData = !loading && !activeEmpty
  const yMin = extent?.min ?? 0
  const yMax = extent?.max ?? 1
  const box: ChartBox = {
    width: VB_W,
    height: VB_H,
    padding: { top: PAD.top, right: PAD.right, bottom: PAD.bottom, left: PAD.left },
  }
  const plotW = plotWidth(box)
  const plotH = plotHeight(box)

  const firstWindowPoints = windowed.find((w) => w.points.length > 0)?.points ?? []
  const windowStartDay = firstWindowPoints[0]?.day ?? ""
  const isSlotSeries = firstWindowPoints.some((p) => p.slot != null)
  const xCount = isSlotSeries ? windowPointCount : Math.max(windowPointCount, windowDays)
  const axisTicks = isSlotSeries
    ? slotDayTicks(firstWindowPoints, VB_W - PAD.left - PAD.right)
    : dayTicks(windowStartDay, windowDays, VB_W - PAD.left - PAD.right)
  const yTicks = yAxisTicks(yMin, yMax, 6)

  function viewBoxDx(svg: SVGSVGElement, dxClient: number): number {
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0) return 0
    return (dxClient / rect.width) * VB_W
  }

  function handlePointerDown(e: PointerEvent<SVGSVGElement>) {
    if (!onPanBy) return
    if (e.button !== 0) return
    e.currentTarget.focus?.()
    e.preventDefault()
    if (typeof e.currentTarget.setPointerCapture === "function") {
      try {
        e.currentTarget.setPointerCapture(e.pointerId)
      } catch {
        // pointer capture may be unavailable (e.g. jsdom)
      }
    }
    dragRef.current = { pointerId: e.pointerId, startClientX: e.clientX, moved: false }
    setDragging(true)
  }

  function handlePointerMove(e: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current
    if (drag && drag.pointerId === e.pointerId) {
      const dxViewBox = viewBoxDx(e.currentTarget, e.clientX - drag.startClientX)
      if (!drag.moved && Math.abs(dxViewBox) >= 5) {
        drag.moved = true
        setHoverIndex(null)
      }
      if (drag.moved) {
        const clampedDx = Math.max(-plotW, Math.min(plotW, dxViewBox))
        dragGroupRef.current?.setAttribute("transform", `translate(${clampedDx}, 0)`)
      }
      return
    }
    setHoverIndex(indexFromClientX(e.currentTarget, e.clientX))
  }

  function endPointer(e: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    if (
      typeof e.currentTarget.hasPointerCapture === "function" &&
      e.currentTarget.hasPointerCapture(e.pointerId)
    ) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // pointer capture may be unavailable (e.g. jsdom)
      }
    }
    const dxViewBox = viewBoxDx(e.currentTarget, e.clientX - drag.startClientX)
    const wasTap = !drag.moved
    dragRef.current = null
    setDragging(false)
    dragGroupRef.current?.setAttribute("transform", "translate(0, 0)")
    if (wasTap) {
      setHoverIndex(indexFromClientX(e.currentTarget, e.clientX))
    }
    const dayWidth = plotW / Math.max(1, windowDays)
    onPanBy?.(Math.round(dxViewBox / dayWidth))
  }

  function handlePointerLeave() {
    if (!dragging) setHoverIndex(null)
  }

  function handleKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    if (onPanBy) {
      if (e.key === "ArrowLeft") { e.preventDefault(); onPanBy(e.shiftKey ? 7 : 1); return }
      if (e.key === "ArrowRight") { e.preventDefault(); onPanBy(e.shiftKey ? -7 : -1); return }
      if (e.key === "Home") { e.preventDefault(); onPanBy(10_000); return }
      if (e.key === "End") { e.preventDefault(); onPanBy(-10_000); return }
    }
    if (xCount <= 0) return
    let next: number | null = null
    if (e.key === "ArrowLeft") next = (hoverIndex ?? xCount - 1) - 1
    else if (e.key === "ArrowRight") next = (hoverIndex ?? xCount - 1) + 1
    else if (e.key === "Home") next = 0
    else if (e.key === "End") next = xCount - 1
    if (next == null) return
    e.preventDefault()
    setHoverIndex(clampIndex(next, xCount - 1))
  }

  const hoverX = hoverIndex != null ? scaleX(hoverIndex, xCount || 1, box) : 0
  const hoverPoint =
    hoverIndex != null ? windowed.find((w) => w.points[hoverIndex])?.points[hoverIndex] ?? null : null
  const hoverDay = hoverPoint ? (hoverPoint.label ?? hoverPoint.day) : null

  function indexFromClientX(svg: SVGSVGElement, clientX: number): number | null {
    if (xCount <= 0) return null
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0) return null
    const relX = ((clientX - rect.left) / rect.width) * VB_W
    const left = PAD.left
    const right = VB_W - PAD.right
    if (relX < left || relX > right) return null
    const t = (relX - left) / Math.max(1, right - left)
    const idx = Math.round(t * (xCount - 1))
    return Math.max(0, Math.min(xCount - 1, idx))
  }

  const baselineY = scaleY(yMin, yMin, yMax, box)

  function finiteRunPoints(
    points: readonly ChartPoint[],
  ): Array<Array<{ x: number; y: number }>> {
    const runs: Array<Array<{ x: number; y: number }>> = []
    let current: Array<{ x: number; y: number }> = []
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!
      if (Number.isFinite(p.value)) {
        current.push({
          x: scaleX(i, xCount, box),
          y: scaleY(p.value, yMin, yMax, box),
        })
      } else if (current.length > 0) {
        runs.push(current)
        current = []
      }
    }
    if (current.length > 0) runs.push(current)
    return runs
  }

  return (
    <svg
      ref={setSvgEl}
      className={`chart-svg${dragging ? " chart-svg-dragging" : ""}`}
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="none"
      style={{ direction: "ltr", height: VB_H }}
      role="img"
      aria-label={ariaLabel}
      tabIndex={0}
      data-testid="line-chart"
      data-domain={dataDomain}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onPointerLeave={handlePointerLeave}
      onBlur={handlePointerLeave}
      onKeyDown={handleKeyDown}
      onFocus={() => setHoverIndex(xCount > 0 ? xCount - 1 : null)}
    >
      <defs>
        <clipPath id="line-chart-plot-clip">
          <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} />
        </clipPath>
      </defs>

      {yTicks.map((t) => {
        const y = scaleY(t, yMin, yMax, box)
        return (
          <g key={`yt-${t}`}>
            <line x1={PAD.left} y1={y} x2={VB_W - PAD.right} y2={y} stroke="hsl(var(--line))" strokeWidth={1} />
            <text x={PAD.left - 6} y={y + 5} fontSize={CHART_TEXT_SIZE} fontWeight={500} fill="hsl(var(--muted))" textAnchor="end">
              {yFormat(t)}
            </text>
          </g>
        )
      })}

      {axisTicks.map((tick) => {
        const x = scaleX(tick.index, xCount || 1, box)
        return (
          <g key={`xt-${tick.index}`}>
            <line x1={x} y1={PAD.top} x2={x} y2={VB_H - PAD.bottom} stroke="hsl(var(--line))" strokeWidth={1} opacity={0.35} />
            {tick.label != null ? (
              <text x={x} y={VB_H - 10} fontSize={CHART_TEXT_SIZE} fontWeight={500} fill="hsl(var(--muted))" textAnchor="middle">
                {tick.label}
              </text>
            ) : null}
          </g>
        )
      })}

      {showData ? (
        <g clipPath="url(#line-chart-plot-clip)">
          <g ref={dragGroupRef}>
            {windowed.map(({ dataset, points }) => {
            const kind = dataset.kind ?? "line"
            const groupSeries = kind === "bars" ? `${dataset.id}-bars` : kind === "area" ? `${dataset.id}-area` : dataset.id
            if (kind === "bars") {
              const rects = barRects(
                points.map((p) => p.value),
                yMax > 0 ? yMax : 1,
                box,
              )
              return (
                <g key={dataset.id} data-dataset-id={dataset.id} data-series={groupSeries}>
                  {rects.map((r, i) =>
                    Number.isFinite(points[i]?.value) ? (
                      <rect
                        key={i}
                        data-series="bar"
                        data-dataset-id={dataset.id}
                        x={r.x}
                        y={r.y}
                        width={r.width}
                        height={r.height}
                        fill={dataset.color}
                      />
                    ) : null,
                  )}
                </g>
              )
            }
            if (kind === "area") {
              const runs = finiteRunPoints(points).filter((run) => run.length >= 2)
              return (
                <g key={dataset.id} data-dataset-id={dataset.id} data-series={groupSeries}>
                  {runs.map((run, i) => (
                    <path
                      key={`area-${i}`}
                      data-series="area"
                      data-dataset-id={dataset.id}
                      d={areaPath(run, baselineY)}
                      fill={dataset.color}
                      opacity={0.2}
                    />
                  ))}
                  {runs.map((run, i) => (
                    <path
                      key={`line-${i}`}
                      data-series="line"
                      data-dataset-id={dataset.id}
                      d={smoothPath(run)}
                      fill="none"
                      stroke={dataset.color}
                      strokeWidth={2}
                    />
                  ))}
                </g>
              )
            }
            const runs = finiteRunPoints(points).filter((run) => run.length >= 1)
            return (
              <g key={dataset.id} data-dataset-id={dataset.id} data-series={groupSeries}>
                {runs.map((run, i) => (
                  <path
                    key={i}
                    data-series="line"
                    data-dataset-id={dataset.id}
                    d={smoothPath(run)}
                    fill="none"
                    stroke={dataset.color}
                    strokeWidth={2}
                  />
                ))}
              </g>
            )
          })}
        </g>
        </g>
      ) : null}

      {showData && annotations
        ? annotations.map((annotation, i) => {
            const y = scaleY(annotation.value, yMin, yMax, box)
            return (
              <g key={`annotation-${i}`} data-series="annotation">
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={VB_W - PAD.right}
                  y2={y}
                  stroke="hsl(var(--ember))"
                  strokeWidth={1.5}
                  strokeDasharray={annotation.dashed ? "5 4" : undefined}
                  opacity={0.9}
                />
                <text
                  x={VB_W - PAD.right - 4}
                  y={y - 4}
                  fontSize={CHART_TEXT_SIZE}
                  fontWeight={500}
                  fill="hsl(var(--ember))"
                  textAnchor="end"
                >
                  {annotation.label}
                </text>
              </g>
            )
          })
        : null}

      {loading ? (
        <rect
          className="skeleton"
          data-testid="line-chart-loading"
          x={PAD.left}
          y={PAD.top}
          width={plotW}
          height={plotH}
          rx={12}
          fill="hsl(var(--raised))"
          aria-hidden="true"
        />
      ) : null}

      {!loading && activeEmpty && emptyNote != null ? (
        <foreignObject x={PAD.left} y={PAD.top} width={plotW} height={plotH}>
          <div
            className="muted text-sm"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", textAlign: "center" }}
          >
            {emptyNote}
          </div>
        </foreignObject>
      ) : null}

      {showData && hoverIndex != null && hoverDay != null ? (
        <g data-testid="chart-tooltip">
          <line x1={hoverX} y1={PAD.top} x2={hoverX} y2={VB_H - PAD.bottom} stroke="hsl(var(--muted))" strokeWidth={1} opacity={0.6} />
          {(() => {
            const lines: string[] = [hoverDay]
            for (const { dataset, points } of windowed) {
              const p = points[hoverIndex]
              if (!p || !Number.isFinite(p.value)) continue
              lines.push(`${dataset.label}: ${yFormat(p.value)}`)
              if (tooltipFormat) {
                for (const extra of tooltipFormat(dataset, p, { width: plotW, height: plotH })) lines.push(extra)
              }
            }
            const tw = 220
            const th = 16 + lines.length * 17
            let tx = hoverX + 8
            if (tx + tw > VB_W - 4) tx = hoverX - tw - 8
            const ty = PAD.top + 4
            return (
              <g>
                <rect x={tx} y={ty} width={tw} height={th} rx={6} fill="hsl(var(--surface))" stroke="hsl(var(--line))" />
                {lines.map((l, i) => (
                  <text key={i} x={tx + 8} y={ty + 16 + i * 17} fontSize={CHART_TEXT_SIZE} fontWeight={i === 0 ? 700 : undefined} fill={i === 0 ? "hsl(var(--ink))" : "hsl(var(--muted))"}>
                    {l}
                  </text>
                ))}
              </g>
            )
          })()}
        </g>
      ) : null}
    </svg>
  )
}
