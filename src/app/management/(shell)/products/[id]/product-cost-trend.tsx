"use client"

import { useMemo, useState } from "react"
import type { AdminCostWindowDto } from "@/api/contracts/admin"
import { buildFullLiveGrid, sliceDayWindow, utcDaySpan, widenSpan } from "@/frontend/charts/chart-geometry"
import { LineChart } from "@/frontend/charts/line-chart"
import { ChartLegend } from "@/frontend/charts/chart-legend"
import { useChartViewport } from "@/frontend/charts/use-chart-viewport"
import type { ChartDataset, ChartPoint } from "@/frontend/charts/types"
import { formatMilliUsd } from "@/frontend/format"

const WINDOW_WIDTH_OPTIONS = [7, 14, 30] as const
type WindowWidth = 7 | 14 | 30
const WINDOW_WIDTH_LABELS: Record<WindowWidth, string> = {
  7: "٧ أيام",
  14: "١٤ يوم",
  30: "٣٠ يوم",
}

const LIVE_DATASETS: readonly ChartDataset[] = [
  { id: "cost-max", label: "الحد الأعلى", color: "hsl(var(--jade))", points: [] },
  { id: "cost-avg", label: "المتوسط", color: "hsl(var(--ember))", points: [] },
  { id: "cost-min", label: "الحد الأدنى", color: "hsl(var(--sky))", points: [] },
]

function formatLiveLabel(day: string, hour: number): string {
  const mmdd = day.slice(5)
  const hh = String(hour).padStart(2, "0")
  return `${mmdd} ${hh}:00`
}

function dayOfWindow(w: AdminCostWindowDto): string {
  return w.windowStart.slice(0, 10)
}

export type ProductCostTrendProps = {
  readonly windows: readonly AdminCostWindowDto[]
}

export default function ProductCostTrend({ windows }: ProductCostTrendProps) {
  const daySeries = useMemo(() => {
    const seen = new Set<string>()
    const days: { day: string }[] = []
    for (const w of windows) {
      const day = dayOfWindow(w)
      if (!seen.has(day)) {
        seen.add(day)
        days.push({ day })
      }
    }
    days.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    return days
  }, [windows])

  const historySpan = useMemo(() => {
    const first = daySeries[0]?.day
    const latest = daySeries[daySeries.length - 1]?.day
    return first && latest ? utcDaySpan(first, latest) : null
  }, [daySeries])

  const { windowDays, offsetDays, setWindowDays, panBy, reset } = useChartViewport({
    length: historySpan?.days ?? 0,
    defaultWindowDays: 30,
  })
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set())

  const windowRows = useMemo(
    () => sliceDayWindow(daySeries, offsetDays, windowDays),
    [daySeries, offsetDays, windowDays],
  )
  const windowStartDay = windowRows[0]?.day ?? ""
  const windowEndDay = windowRows[windowRows.length - 1]?.day ?? ""

  const livePoints = useMemo(
    () =>
      windows.map((w) => {
        const d = new Date(w.windowStart)
        return {
          day: w.windowStart.slice(0, 10),
          hour: d.getUTCHours(),
          egpPerUsdtValue: w.currentValue,
          minEgpPerUsdtValue: w.minValue,
          avgEgpPerUsdtValue: w.avgValue,
          maxEgpPerUsdtValue: w.maxValue,
        }
      }),
    [windows],
  )

  const gridSpan = useMemo(
    () => (historySpan ? widenSpan(historySpan, windowDays) : undefined),
    [historySpan, windowDays],
  )

  const liveGrid = useMemo(
    () => (gridSpan ? buildFullLiveGrid(livePoints, 6, gridSpan) : []),
    [livePoints, gridSpan],
  )

  const datasets = useMemo<ChartDataset[]>(() => {
    const slotsPerDay = 4
    const maxPoints: ChartPoint[] = []
    const avgPoints: ChartPoint[] = []
    const minPoints: ChartPoint[] = []
    liveGrid.forEach((s, index) => {
      const label = formatLiveLabel(s.day, s.hour)
      const slotIndex = index % slotsPerDay
      maxPoints.push({ day: s.day, value: s.liveMax != null ? Math.round(s.liveMax * 1000) : Number.NaN, slot: slotIndex, label })
      avgPoints.push({ day: s.day, value: s.liveAvg != null ? Math.round(s.liveAvg * 1000) : Number.NaN, slot: slotIndex, label })
      minPoints.push({ day: s.day, value: s.liveMin != null ? Math.round(s.liveMin * 1000) : Number.NaN, slot: slotIndex, label })
    })
    return [
      { id: "cost-max", label: "الحد الأعلى", color: "hsl(var(--jade))", points: maxPoints },
      { id: "cost-avg", label: "المتوسط", color: "hsl(var(--ember))", points: avgPoints },
      { id: "cost-min", label: "الحد الأدنى", color: "hsl(var(--sky))", points: minPoints },
    ].filter((d) => d.points.length > 0)
  }, [liveGrid])

  if (windows.length === 0) {
    return <p className="empty mt-3">مفيش بيانات تكلفة بعد.</p>
  }

  const hasAny = datasets.some((d) => d.points.some((p) => Number.isFinite(p.value)))
  if (!hasAny) {
    return <p className="empty mt-3">مفيش بيانات تكلفة بعد.</p>
  }

  const latest = windows[windows.length - 1]!
  const ariaLabel = `مخطط اتجاه تكلفة المنتج، من ${windowStartDay || "—"} إلى ${windowEndDay || "—"} خلال نافذة ${windowDays} يوم. استخدم مفاتيح الأسهم لتحريك النافذة.`

  function handleWindowDaysChange(next: WindowWidth) {
    setWindowDays(next)
  }

  return (
    <>
      <div className="toolbar text-sm mt-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="segmented" role="group" aria-label="عرض النافذة">
            {WINDOW_WIDTH_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                className="segment"
                data-testid={`window-width-${opt}`}
                aria-pressed={windowDays === opt}
                onClick={() => handleWindowDaysChange(opt)}
              >
                {WINDOW_WIDTH_LABELS[opt]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="segment"
            data-testid="window-reset"
            onClick={reset}
            disabled={offsetDays === 0}
          >
            الأحدث
          </button>
        </div>
      </div>

      <div data-testid="cost-window-legend">
        <ChartLegend
          datasets={LIVE_DATASETS}
          hiddenIds={hiddenIds}
          onToggle={(id) =>
            setHiddenIds((prev) => {
              const next = new Set(prev)
              if (next.has(id)) next.delete(id)
              else next.add(id)
              return next
            })
          }
        />
      </div>

      <LineChart
        datasets={datasets}
        windowDays={windowDays}
        offsetDays={offsetDays}
        yFormat={(v) => formatMilliUsd(v)}
        ariaLabel={ariaLabel}
        hiddenIds={hiddenIds}
        emptyLabel="مفيش بيانات تكلفة بعد."
        annotations={[{ value: latest.currentValue, label: "الحالي", dashed: true }]}
        height={340}
        onPanBy={panBy}
      />
    </>
  )
}
