"use client"
/**
 * Renders a single-domain trend chart (live-cost/WAC/profit) over a fixed
 * 30-day window controlled by an external offset.
 */

import { useMemo, useState } from "react"
import { buildFullLiveGrid, sliceDayWindow } from "@/frontend/charts/chart-geometry"
import { LineChart } from "@/frontend/charts/line-chart"
import { ChartLegend } from "@/frontend/charts/chart-legend"
import type { ChartDataset, ChartPoint } from "@/frontend/charts/types"

type P2pPoint = {
  readonly day: string
  readonly hour?: string | number | null
  readonly egpPerUsdtValue: number
  readonly minEgpPerUsdtValue?: number
  readonly avgEgpPerUsdtValue?: number
  readonly maxEgpPerUsdtValue?: number
}

export type TrendChartProps = {
  readonly p2p: readonly P2pPoint[]
  readonly wac: readonly { readonly day: string; readonly wacEgpValue: number }[]
  readonly profit: readonly { readonly day: string; readonly marginUsdValue: number }[] // ascending, gap-filled daily
  readonly loading?: boolean
  readonly windowOffsetDays: number
  readonly maxWindowOffsetDays: number
  readonly onWindowOffsetChange?: (offset: number) => void
  /** First day (YYYY-MM-DD) of the window; independent of per-domain data. */
  readonly windowStartDay?: string
  /** Window width in days (7, 14, or 30). Defaults to 30. */
  readonly windowDays?: number
  readonly currentP2pValue?: number | null
  readonly domain?: Domain
  readonly profitMode?: ProfitMode
}
export type ProfitMode = "daily" | "cumulative"
export type Domain = "live-cost" | "wac" | "profit"

export const DOMAIN_OPTIONS: readonly { readonly value: Domain; readonly label: string }[] = [
  { value: "live-cost", label: "تكلفة USDT الحية" },
  { value: "wac", label: "USDT WAC" },
  { value: "profit", label: "الربح" },
]

const LIVE_DATASETS: readonly ChartDataset[] = [
  { id: "live-max", label: "الحد الأعلى", color: "hsl(var(--jade))", points: [] },
  { id: "live-avg", label: "المتوسط", color: "hsl(var(--ember))", points: [] },
  { id: "live-min", label: "الحد الأدنى", color: "hsl(var(--sky))", points: [] },
]

const DEFAULT_WINDOW_DAYS = 30

function formatEgpTick(milli: number): string {
  return (milli / 1000).toFixed(2)
}

function formatUsdValue(milli: number): string {
  return (milli / 1000).toFixed(2)
}

function formatLiveLabel(day: string, hour: number): string {
  const mmdd = day.slice(5)
  const hh = String(hour).padStart(2, "0")
  return `${mmdd} ${hh}:00`
}

function clampOffset(value: number, max: number): number {
  return Math.max(0, Math.min(max, Math.round(value)))
}

export default function TrendChart({
  p2p,
  wac,
  profit,
  loading = false,
  windowOffsetDays,
  maxWindowOffsetDays,
  onWindowOffsetChange,
  windowStartDay,
  windowDays = DEFAULT_WINDOW_DAYS,
  currentP2pValue = null,
  domain = "live-cost",
  profitMode = "daily",
}: TrendChartProps) {
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set())

  const windowProfit = useMemo(
    () => sliceDayWindow(profit, windowOffsetDays, windowDays),
    [profit, windowOffsetDays, windowDays],
  )
  const axisStartDay = windowStartDay ?? windowProfit[0]?.day ?? ""

  const liveGrid = useMemo(() => {
    if (domain !== "live-cost") return []
    const dailySeries = profit.length > 0 ? profit : wac
    if (dailySeries.length > 0) {
      const oldestDay = dailySeries[0]!.day
      const startMs = Date.parse(`${oldestDay}T00:00:00.000Z`)
      const days = dailySeries.length
      if (Number.isFinite(startMs) && days > 0) {
        return buildFullLiveGrid(p2p, 3, { startMs, days })
      }
    }
    return buildFullLiveGrid(p2p, 3)
  }, [domain, p2p, profit, wac])

  const hasExplicitMinMax = useMemo(
    () => p2p.some((p) => p.minEgpPerUsdtValue != null || p.maxEgpPerUsdtValue != null),
    [p2p],
  )

  const liveDatasets = useMemo<ChartDataset[]>(() => {
    if (domain !== "live-cost") return []
    const maxPoints: ChartPoint[] = []
    const avgPoints: ChartPoint[] = []
    const minPoints: ChartPoint[] = []
    liveGrid.forEach((slot, index) => {
      const label = formatLiveLabel(slot.day, slot.hour)
      const slotIndex = index % 8
      avgPoints.push({
        day: slot.day,
        value: slot.liveAvg != null ? Math.round(slot.liveAvg * 1000) : Number.NaN,
        slot: slotIndex,
        label,
      })
      if (hasExplicitMinMax) {
        minPoints.push({
          day: slot.day,
          value: slot.liveMin != null ? Math.round(slot.liveMin * 1000) : Number.NaN,
          slot: slotIndex,
          label,
        })
        maxPoints.push({
          day: slot.day,
          value: slot.liveMax != null ? Math.round(slot.liveMax * 1000) : Number.NaN,
          slot: slotIndex,
          label,
        })
      }
    })
    return [
      { id: "live-max", label: "الحد الأعلى", color: "hsl(var(--jade))", points: maxPoints },
      { id: "live-avg", label: "المتوسط", color: "hsl(var(--ember))", points: avgPoints },
      { id: "live-min", label: "الحد الأدنى", color: "hsl(var(--sky))", points: minPoints },
    ].filter((dataset) => dataset.points.length > 0)
  }, [domain, liveGrid, hasExplicitMinMax])

  const wacWindow = useMemo(
    () => sliceDayWindow(wac, windowOffsetDays, windowDays),
    [wac, windowOffsetDays, windowDays],
  )
  const wacDatasets = useMemo<ChartDataset[]>(() => {
    if (domain !== "wac") return []
    return [
      {
        id: "wac",
        label: "USDT WAC",
        color: "hsl(var(--violet))",
        points: wacWindow.map((row) => ({ day: row.day, value: row.wacEgpValue * 10 })),
      },
    ]
  }, [domain, wacWindow])

  const profitDatasets = useMemo<ChartDataset[]>(() => {
    if (domain !== "profit") return []
    if (profitMode === "cumulative") {
      let cum = 0
      return [
        {
          id: "profit",
          label: "الربح التراكمي",
          color: "hsl(var(--jade))",
          kind: "area",
          points: windowProfit.map((row) => {
            cum += row.marginUsdValue
            return { day: row.day, value: cum * 10 }
          }),
        },
      ]
    }
    return [
      {
        id: "profit",
        label: "الربح اليومي",
        color: "hsl(var(--jade))",
        kind: "bars",
        points: windowProfit.map((row) => ({ day: row.day, value: row.marginUsdValue * 10 })),
      },
    ]
  }, [domain, profitMode, windowProfit])

  const datasets = domain === "live-cost" ? liveDatasets : domain === "wac" ? wacDatasets : profitDatasets
  const yFormat = domain === "profit" ? formatUsdValue : formatEgpTick

  const onPanBy = onWindowOffsetChange
    ? (days: number) => {
        const next = clampOffset(windowOffsetDays + days, maxWindowOffsetDays)
        if (next !== windowOffsetDays) onWindowOffsetChange(next)
      }
    : undefined

  const annotations =
    domain === "live-cost" && currentP2pValue != null
      ? [{ value: currentP2pValue, label: `الحالي ${formatEgpTick(currentP2pValue)} ج.م`, dashed: true }]
      : undefined

  const emptyNote = !loading ? <span data-testid="empty-domain-note">مفيش بيانات كافية للمجال ده.</span> : undefined

  const chartAria = `رسم ${domain === "live-cost" ? "تكلفة USDT الحية بنقاط كل 3 ساعات" : domain === "wac" ? "USDT WAC" : "الربح"} ${axisStartDay ? `من ${axisStartDay}` : ""} خلال نافذة ${windowDays} يوم إلى ... اسحب للتنقل أو استخدم مفاتيح الأسهم.`

  return (
    <article className="chart-card">
      <div className="chart-card-head">
        <div>
          <p className="card-kicker">اتجاه الخزانة</p>
          <h3 className="text-base font-bold text-ink">{domain === "live-cost" ? "تكلفة USDT الحية" : domain === "wac" ? "USDT WAC" : "الربح"}</h3>
        </div>
        {domain === "live-cost" ? (
          <div data-testid="live-cost-legend">
            <ChartLegend
              datasets={LIVE_DATASETS}
              hiddenIds={hiddenIds}
              onToggle={(id) => setHiddenIds((prev) => {
                const next = new Set(prev)
                if (next.has(id)) next.delete(id)
                else next.add(id)
                return next
              })}
            />
          </div>
        ) : null}
      </div>
      <div className="chart-card-body">
        <LineChart
          datasets={datasets}
          windowDays={windowDays}
          offsetDays={windowOffsetDays}
          yFormat={yFormat}
          ariaLabel={chartAria}
          hiddenIds={domain === "live-cost" ? hiddenIds : undefined}
          loading={loading}
          emptyLabel="مفيش بيانات كافية للمجال ده."
          emptyNote={emptyNote}
          annotations={annotations}
          onPanBy={onPanBy}
          height={340}
          dataDomain={domain}
        />
      </div>
    </article>
  )
}
