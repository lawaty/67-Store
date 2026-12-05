 // @vitest-environment jsdom
 import React from "react"
 import { act, cleanup, fireEvent, render } from "@testing-library/react"
 import { afterEach, describe, expect, it, vi } from "vitest"
 import TrendChart from "./trend-chart"
 
 afterEach(() => cleanup())
 
 function utcDays(startDay: string, count: number): string[] {
   const start = Date.parse(`${startDay}T00:00:00.000Z`)
   return Array.from({ length: count }, (_, i) => new Date(start + i * 86400000).toISOString().slice(0, 10))
 }
 
 function sampleProps() {
   // 90 valid calendar days so offset slicing and the 30-day fixed window are observable.
   const days = utcDays("2026-01-01", 90)
   const profit = days.map((day, i) => ({ day, marginUsdValue: (i + 1) * 100 - 500 }))
   const p2p = days.map((day, i) => ({
     day,
     hour: `${day}T00:00:00.000Z`,
     egpPerUsdtValue: 51000 + i * 50,
     minEgpPerUsdtValue: 50000 + i * 50,
     avgEgpPerUsdtValue: 51000 + i * 50,
     maxEgpPerUsdtValue: 52000 + i * 50,
   }))
   const wac = days.map((day, i) => ({ day, wacEgpValue: 4800 + i * 2 }))
   return { profit, p2p, wac }
 }
 
 function renderChart(overrides: Partial<React.ComponentProps<typeof TrendChart>> = {}) {
   return render(
     <TrendChart
       {...sampleProps()}
       windowOffsetDays={0}
       maxWindowOffsetDays={60}
       {...overrides}
     />,
   )
 }
 
 function xLabels(container: HTMLElement): string[] {
   const svg = container.querySelector('[data-testid="line-chart"]')!
   return Array.from(svg.querySelectorAll("text"))
     .map((t) => t.textContent?.trim() ?? "")
     .filter((t) => /^\d{2}-\d{2}$/.test(t))
 }
 
 describe("TrendChart", () => {
  it("windowDays=7 renders 7 day x labels and a single-window live series", () => {
    const { container } = renderChart({ windowDays: 7 })
    const svg = container.querySelector('[data-testid="line-chart"]')!
    expect(xLabels(container)).toHaveLength(7)
    expect(svg.querySelectorAll('[data-dataset-id="live-min"][data-series="line"]').length).toBe(1)
    expect(svg.querySelectorAll('[data-dataset-id="live-avg"][data-series="line"]').length).toBe(1)
    expect(svg.querySelectorAll('[data-dataset-id="live-max"][data-series="line"]').length).toBe(1)
    expect(svg.getAttribute("aria-label")).toContain("خلال نافذة 7 يوم")
  })

  it("windowDays=14 renders 14 day x labels and a single-window live series", () => {
    const { container } = renderChart({ windowDays: 14 })
    const svg = container.querySelector('[data-testid="line-chart"]')!
    expect(xLabels(container)).toHaveLength(14)
    expect(svg.querySelectorAll('[data-dataset-id="live-avg"][data-series="line"]').length).toBe(1)
  })
 
   it("default domain live-cost renders three series and legend, no WAC/profit", () => {
     const { container } = renderChart()
     const svg = container.querySelector('[data-testid="line-chart"]')!
     expect(svg).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-min"]')).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-avg"]')).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-max"]')).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="wac"]')).toBeNull()
     expect(svg.querySelector('[data-dataset-id="profit"]')).toBeNull()
     const legend = container.querySelector('.chart-legend')!
     expect(legend).toBeTruthy()
     expect(legend.textContent).toContain("الحد الأدنى")
     expect(legend.textContent).toContain("المتوسط")
     expect(legend.textContent).toContain("الحد الأعلى")
   })
 
   it("legend order is max, then avg, then min", () => {
     const { container } = renderChart()
     const items = Array.from(container.querySelectorAll('[data-testid^="chart-legend-live-"]')).map(
       (el) => el.getAttribute("data-testid"),
     )
     expect(items).toEqual([
       "chart-legend-live-max",
       "chart-legend-live-avg",
       "chart-legend-live-min",
     ])
   })
 
   it("toggling a legend button hides/shows that series and updates aria-pressed", () => {
     const { container } = renderChart()
     const svg = container.querySelector('[data-testid="line-chart"]')!
     const maxBtn = container.querySelector('[data-testid="chart-legend-live-max"]') as HTMLButtonElement
     expect(maxBtn.tagName).toBe("BUTTON")
     expect(maxBtn.getAttribute("type")).toBe("button")
     expect(maxBtn.getAttribute("aria-pressed")).toBe("true")
     expect(svg.querySelector('[data-dataset-id="live-max"]')).toBeTruthy()
 
     fireEvent.click(maxBtn)
     expect(maxBtn.getAttribute("aria-pressed")).toBe("false")
     expect(svg.querySelector('[data-dataset-id="live-max"]')).toBeNull()
     expect(svg.querySelector('[data-dataset-id="live-avg"]')).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-min"]')).toBeTruthy()
 
     fireEvent.click(maxBtn)
     expect(maxBtn.getAttribute("aria-pressed")).toBe("true")
     expect(svg.querySelector('[data-dataset-id="live-max"]')).toBeTruthy()
   })
 
   it("tooltip omits hidden series row but keeps remaining rows", () => {
     const { container } = renderChart()
     const svg = container.querySelector('[data-testid="line-chart"]')!
     fireEvent.focus(svg)
     expect(container.textContent).toContain("الحد الأدنى:")
     expect(container.textContent).toContain("المتوسط:")
     expect(container.textContent).toContain("الحد الأعلى:")
 
     fireEvent.click(container.querySelector('[data-testid="chart-legend-live-max"]')!)
     fireEvent.blur(svg)
     fireEvent.focus(svg)
     expect(container.textContent).not.toContain("الحد الأعلى:")
     expect(container.textContent).toContain("الحد الأدنى:")
     expect(container.textContent).toContain("المتوسط:")
   })
 
   it("y-domain (over the buffer) tightens when max is hidden", () => {
     const days = utcDays("2026-01-01", 90)
     const profit = days.map((day, i) => ({ day, marginUsdValue: (i + 1) * 100 - 500 }))
     const p2p = days.map((day) => ({
       day,
       hour: `${day}T00:00:00.000Z`,
       egpPerUsdtValue: 51000,
       minEgpPerUsdtValue: 50000,
       avgEgpPerUsdtValue: 51000,
       maxEgpPerUsdtValue: 60000,
     }))
     const { container } = renderChart({ profit, p2p, wac: [] })
     const svg = container.querySelector('[data-testid="line-chart"]')!
     const yTickTexts = () =>
       Array.from(svg.querySelectorAll("text"))
         .map((t) => t.textContent?.trim() ?? "")
         .filter((t) => /^\d+\.\d+$/.test(t))
         .map(Number)
     const beforeMax = Math.max(...yTickTexts())
     fireEvent.click(container.querySelector('[data-testid="chart-legend-live-max"]')!)
     const afterMax = Math.max(...yTickTexts())
     expect(afterMax).toBeLessThan(beforeMax)
   })
 
   it("renders at least 4 numeric y labels and draws the padded top bound above raw data max", () => {
     const { container } = renderChart()
     const svg = container.querySelector('[data-testid="line-chart"]')!
     const yTickTexts = Array.from(svg.querySelectorAll("text"))
       .map((t) => t.textContent?.trim() ?? "")
       .filter((t) => /^\d+\.\d+$/.test(t))
       .map(Number)
     expect(yTickTexts.length).toBeGreaterThanOrEqual(4)
     const rawMax = 52.0
     expect(Math.max(...yTickTexts)).toBeGreaterThan(rawMax)
   })
 
   it("viewBox follows the measured width", () => {
     class FakeResizeObserver {
       static current: FakeResizeObserver | null = null
       callback: ResizeObserverCallback
       constructor(callback: ResizeObserverCallback) {
         this.callback = callback
         FakeResizeObserver.current = this
       }
       observe() {}
       unobserve() {}
       disconnect() {}
     }
     const originalResizeObserver = globalThis.ResizeObserver
     globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver
     try {
       const { container } = renderChart()
       act(() => {
         FakeResizeObserver.current!.callback(
           [{ contentRect: { width: 1200 } } as ResizeObserverEntry],
           FakeResizeObserver.current as unknown as ResizeObserver,
         )
       })
       const svg = container.querySelector('[data-testid="line-chart"]')!
       expect(svg.getAttribute("viewBox")).toBe("0 0 1200 340")
     } finally {
       globalThis.ResizeObserver = originalResizeObserver
     }
   })
 
  it("uses line paths for all three live-cost series", () => {
    const { container } = renderChart()
    const svg = container.querySelector('[data-testid="line-chart"]')!
    for (const id of ["live-min", "live-avg", "live-max"]) {
      const paths = svg.querySelectorAll(`[data-dataset-id="${id}"][data-series="line"]`)
      expect(paths.length).toBe(1)
      expect(paths[0]!.getAttribute("d")).toBeTruthy()
    }
  })
 
   it("fixed window with 90-day fixture renders 30 day labels and MM-DD labels every 3rd day", () => {
     const { container } = renderChart()
     const labels = xLabels(container)
     expect(labels).toHaveLength(10)
     expect(labels[0]).toBe("03-02")
     expect(labels[1]).toBe("03-05")
     expect(labels[labels.length - 1]).toBe("03-29")
     for (const label of labels) expect(label).toMatch(/^\d{2}-\d{2}$/)
   })
 
   it("tooltip shows MM-DD HH:00 for a live point", () => {
     const { container } = renderChart()
     const svg = container.querySelector('[data-testid="line-chart"]')!
     fireEvent.focus(svg) // selects last point (last 3h slot of 2026-03-31)
     expect(container.textContent).toContain("03-31 21:00")
     expect(container.textContent).toContain("الحد الأدنى:")
     expect(container.textContent).toContain("المتوسط:")
     expect(container.textContent).toContain("الحد الأعلى:")
   })
 
   it("offset prop slices the window to older dates", () => {
     const { container } = renderChart({ windowOffsetDays: 30, maxWindowOffsetDays: 60 })
     const labels = xLabels(container)
     expect(labels[0]).toBe("01-31")
     expect(labels).not.toContain("03-02")
     const svg = container.querySelector('[data-testid="line-chart"]')!
     fireEvent.focus(svg)
     expect(container.textContent).toContain("03-01 21:00")
   })
 
   it("does not render above-chart sparsity notes and keeps the legend", () => {
     const sparseDays = ["2026-04-01", "2026-04-02"]
     const sparseProfit = sparseDays.map((day, i) => ({ day, marginUsdValue: (i + 1) * 100 }))
     const sparseP2p = sparseDays.map((day, i) => ({
       day,
       hour: `${day}T00:00:00.000Z`,
       egpPerUsdtValue: 51000 + i * 50,
       minEgpPerUsdtValue: 50000 + i * 50,
       avgEgpPerUsdtValue: 51000 + i * 50,
       maxEgpPerUsdtValue: 52000 + i * 50,
     }))
     const sparseWac = sparseDays.map((day, i) => ({ day, wacEgpValue: 4800 + i * 2 }))
     const { container: sparse, rerender } = render(
       <TrendChart
         profit={sparseProfit}
         p2p={sparseP2p}
         wac={sparseWac}
         windowOffsetDays={0}
         maxWindowOffsetDays={0}
       />,
     )
     expect(sparse.textContent).not.toContain("المنحنى بيتشكل بعد 3 نقط من بيانات P2P")
     expect(sparse.textContent).not.toContain("منحنيات الحد الأدنى والأعلى بتنظهر بعد 2 نقطة")
     expect(sparse.textContent).not.toContain("الاتجاه")
     expect(sparse.querySelector('.chart-legend')).toBeTruthy()
     expect(sparse.querySelectorAll('[data-testid^="chart-legend-live-"]')).toHaveLength(3)
 
     rerender(
       <TrendChart
         profit={sparseProfit}
         p2p={sparseP2p}
         wac={sparseWac}
         windowOffsetDays={0}
         maxWindowOffsetDays={0}
         domain="wac"
       />,
     )
     expect(sparse.querySelector('.chart-legend')).toBeNull()
     rerender(
       <TrendChart
         profit={sparseProfit}
         p2p={sparseP2p}
         wac={sparseWac}
         windowOffsetDays={0}
         maxWindowOffsetDays={0}
         domain="profit"
       />,
     )
     expect(sparse.querySelector('.chart-legend')).toBeNull()
 
     cleanup()
     const { container: full } = renderChart()
     expect(full.textContent).not.toContain("المنحنى بيتشكل بعد 3 نقط من بيانات P2P")
     expect(full.textContent).not.toContain("منحنيات الحد الأدنى والأعلى بتنظهر بعد 2 نقطة")
     expect(full.textContent).not.toContain("الاتجاه")
     expect(full.querySelector('.chart-legend')).toBeTruthy()
   })
 
   it("switching to wac renders only the WAC curve", () => {
     const { container } = renderChart({ domain: "wac" })
     const svg = container.querySelector('[data-testid="line-chart"]')!
     expect(svg.querySelector('[data-dataset-id="wac"][data-series="line"]')).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-min"]')).toBeNull()
     expect(svg.querySelector('[data-dataset-id="live-avg"]')).toBeNull()
     expect(svg.querySelector('[data-dataset-id="live-max"]')).toBeNull()
     expect(svg.querySelector('[data-series="bar"]')).toBeNull()
     expect(svg.querySelector('[data-series="area"]')).toBeNull()
     expect(container.querySelector('.chart-legend')).toBeNull()
   })
 
   it("switching to profit renders bars; cumulative renders area", () => {
     const { container, rerender } = renderChart({ domain: "profit" })
     const svg = container.querySelector('[data-testid="line-chart"]')!
     expect(svg.querySelector('[data-dataset-id="profit"][data-series="bar"]')).toBeTruthy()
     expect(svg.querySelector('[data-series="area"]')).toBeNull()
     expect(svg.querySelector('[data-dataset-id="live-min"]')).toBeNull()
 
     rerender(
       <TrendChart
         {...sampleProps()}
         windowOffsetDays={0}
         maxWindowOffsetDays={60}
         domain="profit"
         profitMode="cumulative"
       />,
     )
     expect(container.querySelector('[data-series="area"]')).toBeTruthy()
     expect(container.querySelector('[data-series="bar"]')).toBeNull()
   })
 
   it("old P2P points without min/max still render the average curve only", () => {
     const days = utcDays("2026-04-01", 10)
     const profit = days.map((day, i) => ({ day, marginUsdValue: (i + 1) * 100 }))
     const p2p = days.map((day, i) => ({ day, hour: `${day}T00:00:00.000Z`, egpPerUsdtValue: 51000 + i * 50 }))
     const wac = days.map((day, i) => ({ day, wacEgpValue: 4800 + i * 2 }))
     const { container } = render(
       <TrendChart profit={profit} p2p={p2p} wac={wac} windowOffsetDays={0} maxWindowOffsetDays={0} />,
     )
     const svg = container.querySelector('[data-testid="line-chart"]')!
     expect(svg.querySelector('[data-dataset-id="live-avg"]')).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-min"]')).toBeNull()
     expect(svg.querySelector('[data-dataset-id="live-max"]')).toBeNull()
   })
 
   it("profit daily/cumulative toggle only affects the profit domain", () => {
     const { container, rerender } = renderChart({ domain: "profit", profitMode: "cumulative" })
     expect(container.querySelector('[data-series="area"]')).toBeTruthy()
 
     rerender(
       <TrendChart
         {...sampleProps()}
         windowOffsetDays={0}
         maxWindowOffsetDays={60}
         domain="live-cost"
         profitMode="cumulative"
       />,
     )
     expect(container.querySelector('[data-dataset-id="live-avg"]')).toBeTruthy()
     expect(container.querySelector('[data-series="area"]')).toBeNull()
   })
 
   it("renders loading/empty states with no svg throw", () => {
     const { container: c1 } = render(
       <TrendChart p2p={[]} wac={[]} profit={[]} loading windowOffsetDays={0} maxWindowOffsetDays={0} />,
     )
     expect(c1.querySelector('[data-testid="line-chart"]')).toBeTruthy()
     expect(c1.querySelectorAll(".skeleton").length).toBeGreaterThanOrEqual(1)
 
     cleanup()
     const { container: c2 } = render(
       <TrendChart p2p={[]} wac={[]} profit={[]} windowOffsetDays={0} maxWindowOffsetDays={0} />,
     )
     expect(c2.textContent).toContain("مفيش بيانات كافية للمجال ده.")
     expect(c2.querySelector('.chart-legend')).toBeTruthy()
     expect(c2.querySelectorAll('[data-testid^="chart-legend-live-"]')).toHaveLength(3)
   })
 
   it("keeps chart and shows in-plot note when the selected domain has no data in the window", () => {
     const { profit, p2p } = sampleProps()
     const { container, rerender } = render(
       <TrendChart
         profit={profit}
         p2p={p2p}
         wac={[]}
         windowOffsetDays={0}
         maxWindowOffsetDays={60}
         windowStartDay="2026-03-02"
         domain="wac"
       />,
     )
     const svg = container.querySelector('[data-testid="line-chart"]')!
     expect(svg).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="wac"]')).toBeNull()
     expect(svg.textContent || container.textContent).toContain("مفيش بيانات كافية للمجال ده.")
 
     rerender(
       <TrendChart
         profit={profit}
         p2p={p2p}
         wac={[]}
         windowOffsetDays={0}
         maxWindowOffsetDays={60}
         windowStartDay="2026-03-02"
         domain="live-cost"
       />,
     )
     expect(container.querySelector('[data-dataset-id="live-avg"]')).toBeTruthy()
   })
 
   it("panning to a region with no P2P observations still renders chart, legend, and in-plot note", () => {
     const days = utcDays("2026-01-01", 90)
     const profit = days.map((day, i) => ({ day, marginUsdValue: (i + 1) * 100 }))
     const p2p = days.slice(-30).map((day, i) => ({
       day,
       hour: `${day}T00:00:00.000Z`,
       egpPerUsdtValue: 51000 + i * 10,
       minEgpPerUsdtValue: 50000 + i * 10,
       avgEgpPerUsdtValue: 51000 + i * 10,
       maxEgpPerUsdtValue: 52000 + i * 10,
     }))
     const { container } = render(
       <TrendChart
         p2p={p2p}
         wac={[]}
         profit={profit}
         windowOffsetDays={60}
         maxWindowOffsetDays={60}
         windowStartDay="2026-01-01"
       />,
     )
     const svg = container.querySelector('[data-testid="line-chart"]')!
     expect(svg).toBeTruthy()
     expect(svg.querySelector('[data-dataset-id="live-avg"]')).toBeNull()
     expect(container.textContent).toContain("مفيش بيانات كافية للمجال ده.")
     expect(container.querySelector('.chart-legend')).toBeTruthy()
     expect(container.querySelectorAll('[data-testid^="chart-legend-live-"]')).toHaveLength(3)
   })
 
  it("renders a single live grid over full history for live-cost", () => {
    const { container } = renderChart()
    const svg = container.querySelector('[data-testid="line-chart"]')!
    expect(svg.getAttribute("aria-label")).toContain("بنقاط كل 3 ساعات")
    expect(svg.querySelectorAll('[data-dataset-id="live-avg"][data-series="line"]').length).toBe(1)
    expect(svg.querySelectorAll('[data-dataset-id="live-min"][data-series="line"]').length).toBe(1)
    expect(svg.querySelectorAll('[data-dataset-id="live-max"][data-series="line"]').length).toBe(1)
    expect(xLabels(container)).toHaveLength(10)
  })
 
   it("renders current P2P marker via shared annotation when currentP2pValue is provided", () => {
     const { container } = renderChart({ currentP2pValue: 54000 })
     const svg = container.querySelector('[data-testid="line-chart"]')!
     const annotation = svg.querySelector('[data-series="annotation"]')
     expect(annotation).toBeTruthy()
     expect(annotation!.querySelector("line")?.getAttribute("stroke-dasharray")).toBe("5 4")
     expect(container.textContent).toContain("الحالي")
   })
 
   it("does not render current P2P overlay when currentP2pValue is absent or null", () => {
     const { container } = renderChart()
     expect(container.querySelector('[data-series="annotation"]')).toBeNull()
 
     cleanup()
     const { container: c2 } = renderChart({ currentP2pValue: null })
     expect(c2.querySelector('[data-series="annotation"]')).toBeNull()
   })
 })
 
 function mockSvgRect(svg: SVGSVGElement, width = 720) {
   svg.getBoundingClientRect = () => ({
     left: 0,
     top: 0,
     right: width,
     bottom: 340,
     width,
     height: 340,
     x: 0,
     y: 0,
     toJSON: () => ({}),
   })
   if (!svg.setPointerCapture) (svg as any).setPointerCapture = vi.fn()
   if (!svg.releasePointerCapture) (svg as any).releasePointerCapture = vi.fn()
   if (!svg.hasPointerCapture) (svg as any).hasPointerCapture = () => false
 }
 
 function dayWidthPx(svgWidth = 720) {
   return (628 / 30) * (svgWidth / 720)
 }
 
 describe("TrendChart panning interaction", () => {
   it("pointerMove during drag does not call onWindowOffsetChange; pointerUp commits once", () => {
     const onWindowOffsetChange = vi.fn()
     const { container } = renderChart({ windowOffsetDays: 5, onWindowOffsetChange })
     const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     mockSvgRect(svg)
     const step = dayWidthPx() + 0.5
     fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 100 })
     fireEvent.pointerMove(svg, { pointerId: 1, clientX: 100 + step })
     expect(onWindowOffsetChange).not.toHaveBeenCalled()
     fireEvent.pointerMove(svg, { pointerId: 1, clientX: 100 + step * 1.5 })
     expect(onWindowOffsetChange).not.toHaveBeenCalled()
     fireEvent.pointerUp(svg, { pointerId: 1, clientX: 100 + step * 1.5 })
     expect(onWindowOffsetChange).toHaveBeenCalledTimes(1)
     expect(onWindowOffsetChange.mock.calls[0]?.[0]).toBeGreaterThan(5)
   })
 
   it("drag right by ~1 day commits larger offset on pointerUp; drag left clamps at 0; sub-day drag does not commit", () => {
     const onWindowOffsetChange = vi.fn()
     const { container } = renderChart({ windowOffsetDays: 5, onWindowOffsetChange })
     const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     mockSvgRect(svg)
     const step = dayWidthPx() + 0.5
     fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 100 })
     fireEvent.pointerMove(svg, { pointerId: 1, clientX: 100 + step })
     fireEvent.pointerUp(svg, { pointerId: 1, clientX: 100 + step })
     expect(onWindowOffsetChange).toHaveBeenCalled()
     const last = onWindowOffsetChange.mock.calls.at(-1)?.[0] as number
     expect(last).toBeGreaterThan(5)
 
     onWindowOffsetChange.mockClear()
     fireEvent.pointerDown(svg, { pointerId: 2, button: 0, clientX: 200 })
     fireEvent.pointerMove(svg, { pointerId: 2, clientX: 200 - 300 })
     fireEvent.pointerUp(svg, { pointerId: 2, clientX: 200 - 300 })
     expect(onWindowOffsetChange).toHaveBeenCalledWith(0)
 
     onWindowOffsetChange.mockClear()
     fireEvent.pointerDown(svg, { pointerId: 3, button: 0, clientX: 150 })
     fireEvent.pointerMove(svg, { pointerId: 3, clientX: 150 + 3 })
     fireEvent.pointerUp(svg, { pointerId: 3, clientX: 150 + 3 })
     expect(onWindowOffsetChange).not.toHaveBeenCalled()
   })
 
   it("drag commits once and clamps at both ends on pointerUp", () => {
     const onWindowOffsetChange = vi.fn()
     const { container, rerender } = renderChart({
       windowOffsetDays: 58,
       maxWindowOffsetDays: 60,
       onWindowOffsetChange,
     })
     const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     mockSvgRect(svg)
     const step = dayWidthPx() * 10
     fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 100 })
     fireEvent.pointerMove(svg, { pointerId: 1, clientX: 100 + step })
     expect(onWindowOffsetChange).not.toHaveBeenCalled()
     fireEvent.pointerUp(svg, { pointerId: 1, clientX: 100 + step })
     expect(onWindowOffsetChange).toHaveBeenCalledTimes(1)
     expect(onWindowOffsetChange).toHaveBeenCalledWith(60)
 
     onWindowOffsetChange.mockClear()
     rerender(
       <TrendChart
         {...sampleProps()}
         windowOffsetDays={1}
         maxWindowOffsetDays={60}
         onWindowOffsetChange={onWindowOffsetChange}
       />,
     )
     const svg2 = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     mockSvgRect(svg2)
     fireEvent.pointerDown(svg2, { pointerId: 2, button: 0, clientX: 200 })
     fireEvent.pointerMove(svg2, { pointerId: 2, clientX: 200 - step })
     fireEvent.pointerUp(svg2, { pointerId: 2, clientX: 200 - step })
     expect(onWindowOffsetChange).toHaveBeenCalledTimes(1)
     expect(onWindowOffsetChange).toHaveBeenCalledWith(0)
   })
 
   it("keyboard moves window with clamped offsets and preventDefault", () => {
     const onWindowOffsetChange = vi.fn()
     const { container } = renderChart({
       windowOffsetDays: 10,
       maxWindowOffsetDays: 60,
       onWindowOffsetChange,
     })
     const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
 
     const cases: Array<[string, boolean, number]> = [
       ["ArrowLeft", false, 11],
       ["ArrowRight", false, 9],
       ["ArrowLeft", true, 17],
       ["ArrowRight", true, 3],
       ["Home", false, 60],
       ["End", false, 0],
     ]
     for (const [key, shiftKey, expected] of cases) {
       onWindowOffsetChange.mockClear()
       const ev = new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })
       const prevented = !svg.dispatchEvent(ev) || ev.defaultPrevented
       expect(prevented).toBe(true)
       expect(onWindowOffsetChange).toHaveBeenCalledWith(expected)
     }
   })
 
   it("keyboard clamps at bounds", () => {
     const onWindowOffsetChange = vi.fn()
     const { container, rerender } = renderChart({
       windowOffsetDays: 0,
       maxWindowOffsetDays: 60,
       onWindowOffsetChange,
     })
     const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     fireEvent.keyDown(svg, { key: "ArrowRight" })
     expect(onWindowOffsetChange).not.toHaveBeenCalled()
 
     rerender(
       <TrendChart
         {...sampleProps()}
         windowOffsetDays={60}
         maxWindowOffsetDays={60}
         onWindowOffsetChange={onWindowOffsetChange}
       />,
     )
     const svg2 = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     fireEvent.keyDown(svg2, { key: "ArrowLeft" })
     expect(onWindowOffsetChange).not.toHaveBeenCalled()
   })
 
   it("SVG has chart-svg class and aria-label with dates and arrow-key hint", () => {
     const { container } = renderChart()
     const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     expect(svg.classList.contains("chart-svg")).toBe(true)
     const label = svg.getAttribute("aria-label") ?? ""
     expect(label).toMatch(/\d{4}-\d{2}-\d{2}/)
     expect(label).toContain("إلى")
     expect(label).toContain("مفاتيح الأسهم")
   })
 
   it("resets hover when windowOffsetDays changes", () => {
     const { container, rerender } = renderChart({ windowOffsetDays: 0 })
     const svg = () => container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
     fireEvent.focus(svg())
     expect(container.textContent).toContain("03-31 21:00")
 
     rerender(
       <TrendChart {...sampleProps()} windowOffsetDays={30} maxWindowOffsetDays={60} />,
     )
     expect(container.textContent).not.toContain("03-31 21:00")
   })
 })
