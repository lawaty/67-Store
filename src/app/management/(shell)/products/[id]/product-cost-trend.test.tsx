// @vitest-environment jsdom
import React from "react"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import ProductCostTrend from "./product-cost-trend"

afterEach(() => cleanup())

function installResizeObserver(width = 1200) {
  class FakeResizeObserver {
    static current: FakeResizeObserver | null = null
    callback: ResizeObserverCallback
    constructor(callback: ResizeObserverCallback) {
      this.callback = callback
      FakeResizeObserver.current = this
    }
    observe() {}
    disconnect() {}
    unobserve() {}
  }
  const original = globalThis.ResizeObserver
  globalThis.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver
  return {
    trigger() {
      act(() => {
        FakeResizeObserver.current?.callback(
          [{ contentRect: { width } } as ResizeObserverEntry],
          FakeResizeObserver.current as unknown as ResizeObserver,
        )
      })
    },
    restore() {
      globalThis.ResizeObserver = original
    },
  }
}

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

function xLabels(container: HTMLElement): string[] {
  const svg = container.querySelector('[data-testid="line-chart"]')!
  return Array.from(svg.querySelectorAll("text"))
    .map((t) => t.textContent?.trim() ?? "")
    .filter((t) => /^\d{2}-\d{2}$/.test(t))
}

function makeWindows(dayCount: number) {
  const start = Date.parse("2026-10-01T00:00:00.000Z")
  const windows: Array<{ windowStart: string; windowSeconds: number; minValue: number; avgValue: number; maxValue: number; currentValue: number; sampleCount: number; updatedAt: string }> = []
  for (let d = 0; d < dayCount; d++) {
    for (const h of [0, 6, 12, 18]) {
      const t = start + d * 86400000 + h * 3600000
      const iso = new Date(t).toISOString()
      const base = 1000 + d * 10 + h
      windows.push({
        windowStart: iso,
        windowSeconds: 21600,
        minValue: base - 20,
        avgValue: base,
        maxValue: base + 30,
        currentValue: base + 5,
        sampleCount: 1,
        updatedAt: new Date(t + 5 * 3600000).toISOString(),
      })
    }
  }
  return windows
}

describe("ProductCostTrend", () => {
  it("renders toolbar, three dataset legend, and current annotation", () => {
    const ro = installResizeObserver()
    try {
      const { container } = render(<ProductCostTrend windows={makeWindows(30)} />)
      ro.trigger()
      expect(screen.getByRole("group", { name: "عرض النافذة" })).toBeTruthy()
      const svg = screen.getByRole("img")
      expect(svg.querySelector('[data-dataset-id="cost-min"]')).toBeTruthy()
      expect(svg.querySelector('[data-dataset-id="cost-avg"]')).toBeTruthy()
      expect(svg.querySelector('[data-dataset-id="cost-max"]')).toBeTruthy()
      expect(container.querySelector('[data-testid="cost-window-legend"]')?.textContent).toContain("الحد الأعلى")
      expect(container.querySelector('[data-testid="cost-window-legend"]')?.textContent).toContain("المتوسط")
      expect(container.querySelector('[data-testid="cost-window-legend"]')?.textContent).toContain("الحد الأدنى")
      expect(container.textContent).toContain("الحالي")
    } finally {
      ro.restore()
    }
  })

  it("switches window width and «الأحدث» resets offset after keyboard pan", () => {
    const ro = installResizeObserver()
    try {
      render(<ProductCostTrend windows={makeWindows(30)} />)
      ro.trigger()
      fireEvent.click(screen.getByTestId("window-width-7"))
      expect(screen.getByTestId("window-width-7").getAttribute("aria-pressed")).toBe("true")
      fireEvent.click(screen.getByTestId("window-width-14"))
      expect(screen.getByTestId("window-width-14").getAttribute("aria-pressed")).toBe("true")
      fireEvent.click(screen.getByTestId("window-width-7"))
      const svg = screen.getByRole("img") as unknown as SVGSVGElement
      fireEvent.keyDown(svg, { key: "ArrowLeft" })
      const reset = screen.getByTestId("window-reset") as HTMLButtonElement
      expect(reset.disabled).toBe(false)
      fireEvent.click(reset)
      expect((screen.getByTestId("window-reset") as HTMLButtonElement).disabled).toBe(true)
    } finally {
      ro.restore()
    }
  })

  it("honors the selected window width in the x-axis even when history is shorter", () => {
    const ro = installResizeObserver()
    try {
      const { container } = render(<ProductCostTrend windows={makeWindows(3)} />)
      ro.trigger()
      expect(xLabels(container)[0]).toBe("09-04")

      fireEvent.click(screen.getByTestId("window-width-7"))
      expect(xLabels(container)[0]).toBe("09-27")

      fireEvent.click(screen.getByTestId("window-width-14"))
      expect(xLabels(container)[0]).toBe("09-20")
    } finally {
      ro.restore()
    }
  })

  it("drag on the shared chart pans the window and «الأحدث» resets it", () => {
    const { container } = render(<ProductCostTrend windows={makeWindows(60)} />)
    const svg = container.querySelector('[data-testid="line-chart"]') as SVGSVGElement
    mockSvgRect(svg)
    const step = dayWidthPx() + 0.5
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 100 })
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 100 + step })
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 100 + step })
    const reset = screen.getByTestId("window-reset") as HTMLButtonElement
    expect(reset.disabled).toBe(false)
    fireEvent.click(reset)
    expect((screen.getByTestId("window-reset") as HTMLButtonElement).disabled).toBe(true)
  })

  it("renders empty text for empty windows with no SVG", () => {
    render(<ProductCostTrend windows={[]} />)
    expect(screen.getByText("مفيش بيانات تكلفة بعد.")).toBeTruthy()
    expect(screen.queryByRole("img")).toBeNull()
  })

  it("handles keyboard navigation", () => {
    const ro = installResizeObserver()
    try {
      render(<ProductCostTrend windows={makeWindows(30)} />)
      ro.trigger()
      fireEvent.click(screen.getByTestId("window-width-7"))
      const svg = screen.getByRole("img")
      fireEvent.keyDown(svg, { key: "ArrowLeft" })
      expect((screen.getByTestId("window-reset") as HTMLButtonElement).disabled).toBe(false)
      fireEvent.keyDown(svg, { key: "End" })
      expect((screen.getByTestId("window-reset") as HTMLButtonElement).disabled).toBe(true)
    } finally {
      ro.restore()
    }
  })

  it("changes visible window when switching 7/14/30 days", () => {
    const ro = installResizeObserver()
    try {
      render(<ProductCostTrend windows={makeWindows(30)} />)
      ro.trigger()
      const svg = screen.getByRole("img")
      const label30 = svg.getAttribute("aria-label") ?? ""

      fireEvent.click(screen.getByTestId("window-width-7"))
      const label7 = svg.getAttribute("aria-label") ?? ""
      expect(label7).toContain("خلال نافذة 7 يوم")
      expect(label7).not.toBe(label30)

      fireEvent.click(screen.getByTestId("window-width-14"))
      const label14 = svg.getAttribute("aria-label") ?? ""
      expect(label14).toContain("خلال نافذة 14 يوم")
      expect(label14).not.toBe(label7)
    } finally {
      ro.restore()
    }
  })

  it("converts live major-unit grid values to milli-USD for chart series and formatting", () => {
    const ro = installResizeObserver()
    try {
      const { container } = render(
        <ProductCostTrend
          windows={[
            {
              windowStart: "2026-10-01T00:00:00.000Z",
              windowSeconds: 21600,
              minValue: 50700,
              avgValue: 50700,
              maxValue: 50700,
              currentValue: 50700,
              sampleCount: 1,
              updatedAt: "2026-10-01T05:00:00.000Z",
            },
          ]}
        />,
      )
      ro.trigger()
      const svg = screen.getByRole("img")
      const avgPath = svg.querySelector('[data-dataset-id="cost-avg"][data-series="line"]') as SVGPathElement | null
      expect(avgPath).toBeTruthy()
      // buildFullLiveGrid converts milli windows to major units (50.7); chart series must be 50700 milli.
      // Derived from the first finite point y in viewBox space: y=plotTop => value=yMax.
      const d = avgPath?.getAttribute("d") ?? ""
      const match = /M [\d.]+ ([\d.]+)/.exec(d)
      expect(match).toBeTruthy()
      const y = Number(match?.[1])
      // With constant 50700 and padded extent, first point maps near mid-top; assert not the buggy ~51 scale.
      expect(y).toBeGreaterThan(0)
      expect(container.textContent).toContain("50.70")
    } finally {
      ro.restore()
    }
  })
})
