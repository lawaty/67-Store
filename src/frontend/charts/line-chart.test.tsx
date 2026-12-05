// @vitest-environment jsdom
import React from "react"
import { act, cleanup, fireEvent, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LineChart } from "./line-chart"
import type { ChartDataset, ChartPlotSize, ChartPoint } from "./types"

afterEach(() => cleanup())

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
  // pointer capture APIs may be missing in jsdom
  if (!svg.setPointerCapture) (svg as unknown as { setPointerCapture: unknown }).setPointerCapture = vi.fn()
  if (!svg.releasePointerCapture) (svg as unknown as { releasePointerCapture: unknown }).releasePointerCapture = vi.fn()
  if (!svg.hasPointerCapture) (svg as unknown as { hasPointerCapture: unknown }).hasPointerCapture = () => false
}

const baseDatasets: ChartDataset[] = [
  {
    id: "cost",
    label: "التكلفة",
    color: "red",
    kind: "line",
    points: [
      { day: "2026-01-01", value: 1000 },
      { day: "2026-01-02", value: 2000 },
      { day: "2026-01-03", value: 1500 },
    ],
  },
]

describe("LineChart", () => {
  it("renders empty label when every dataset has no points", () => {
    const { getByText } = render(
      <LineChart
        datasets={[{ id: "a", label: "A", color: "red", points: [] }]}
        windowDays={30}
        offsetDays={0}
        yFormat={(v) => String(v)}
        ariaLabel="test"
        emptyLabel="فاضي"
      />,
    )
    expect(getByText("فاضي")).toBeTruthy()
  })

  it("has one svg with class chart-svg, preserveAspectRatio none, role img and ariaLabel", () => {
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="chart-label" />,
    )
    const svgs = container.querySelectorAll("svg")
    expect(svgs.length).toBe(1)
    const svg = svgs[0]!
    expect(svg.classList.contains("chart-svg")).toBe(true)
    expect(svg.getAttribute("preserveAspectRatio")).toBe("none")
    expect(svg.getAttribute("role")).toBe("img")
    expect(svg.getAttribute("aria-label")).toBe("chart-label")
  })

  it("draws one path per visible dataset, hides hidden ones, removes dataset when hidden", () => {
    const datasets: ChartDataset[] = [
      { id: "a", label: "A", color: "red", points: [{ day: "2026-01-01", value: 1000 }] },
      { id: "b", label: "B", color: "blue", points: [{ day: "2026-01-01", value: 2000 }] },
    ]
    const { container, rerender } = render(
      <LineChart datasets={datasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    expect(container.querySelectorAll('path[data-series="line"]').length).toBe(2)
    rerender(
      <LineChart datasets={datasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" hiddenIds={new Set(["b"])} />,
    )
    expect(container.querySelectorAll('path[data-series="line"]').length).toBe(1)
    expect(container.querySelector('[data-dataset-id="b"]')).toBeNull()
  })

  it("renders bar and area per dataset kind", () => {
    const datasets: ChartDataset[] = [
      { id: "bars", label: "Bars", color: "red", kind: "bars", points: [{ day: "2026-01-01", value: 1000 }, { day: "2026-01-02", value: 2000 }] },
      { id: "area", label: "Area", color: "blue", kind: "area", points: [{ day: "2026-01-01", value: 1000 }, { day: "2026-01-02", value: 1500 }] },
    ]
    const { container } = render(
      <LineChart datasets={datasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    expect(container.querySelectorAll('rect[data-series="bar"]').length).toBe(2)
    expect(container.querySelectorAll('path[data-series="area"]').length).toBe(1)
    expect(container.querySelectorAll('path[data-series="line"]').length).toBe(1)
    expect(container.querySelector('[data-dataset-id="bars"] path[data-series="line"]')).toBeNull()
  })

  it("shows tooltip on pointer move with labels and values and tooltipFormat extra lines", () => {
    const { container } = render(
      <LineChart
        datasets={baseDatasets}
        windowDays={3}
        offsetDays={0}
        yFormat={(v) => `v:${v}`}
        tooltipFormat={(d, p) => [`extra:${p.day}:${d.id}`]}
        ariaLabel="t"
      />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg)
    act(() => {
      fireEvent.pointerMove(svg, { clientX: 74 })
    })
    const tooltip = container.querySelector('[data-testid="chart-tooltip"]')
    expect(tooltip).toBeTruthy()
    expect(tooltip!.textContent).toContain("التكلفة")
    expect(tooltip!.textContent).toContain("v:1000")
    expect(tooltip!.textContent).toContain("extra:2026-01-01:cost")
  })

  it("hides tooltip on pointer leave/blur", () => {
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={3} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg)
    act(() => {
      fireEvent.pointerMove(svg, { clientX: 74 })
    })
    expect(container.querySelector('[data-testid="chart-tooltip"]')).toBeTruthy()
    act(() => {
      fireEvent.pointerLeave(svg)
    })
    expect(container.querySelector('[data-testid="chart-tooltip"]')).toBeNull()
    act(() => {
      fireEvent.pointerMove(svg, { clientX: 74 })
      fireEvent.blur(svg)
    })
    expect(container.querySelector('[data-testid="chart-tooltip"]')).toBeNull()
  })

  it("keyboard ArrowLeft/Right moves hover index on focusable svg", () => {
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={3} offsetDays={0} yFormat={(v) => `v:${v}`} ariaLabel="t" />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg)
    act(() => {
      fireEvent.focus(svg)
    })
    const tooltip = container.querySelector('[data-testid="chart-tooltip"]')
    expect(tooltip).toBeTruthy()
    expect(tooltip!.textContent).toContain("v:1500")
    act(() => {
      fireEvent.keyDown(svg, { key: "ArrowLeft" })
    })
    expect(container.querySelector('[data-testid="chart-tooltip"]')!.textContent).toContain("v:2000")
    act(() => {
      fireEvent.keyDown(svg, { key: "ArrowLeft" })
    })
    expect(container.querySelector('[data-testid="chart-tooltip"]')!.textContent).toContain("v:1000")
    act(() => {
      fireEvent.keyDown(svg, { key: "ArrowRight" })
    })
    expect(container.querySelector('[data-testid="chart-tooltip"]')!.textContent).toContain("v:2000")
  })

  it("loading renders no path and shows the placeholder inside the frame", () => {
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" loading />,
    )
    expect(container.querySelectorAll("path").length).toBe(0)
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThanOrEqual(1)
    expect(container.querySelector("svg")).toBeTruthy()
  })

  it("loading with no data renders the placeholder, not the standalone empty label", () => {
    const { container } = render(
      <LineChart
        datasets={[{ id: "a", label: "A", color: "red", points: [] }]}
        windowDays={30}
        offsetDays={0}
        yFormat={(v) => String(v)}
        ariaLabel="t"
        loading
        emptyLabel="فاضي"
      />,
    )
    expect(container.querySelectorAll("path").length).toBe(0)
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThanOrEqual(1)
    expect(container.textContent).not.toContain("فاضي")
  })

  it("emptyNote keeps the axes and replaces the standalone empty label", () => {
    const { container } = render(
      <LineChart
        datasets={[{ id: "a", label: "A", color: "red", points: [] }]}
        windowDays={30}
        offsetDays={0}
        yFormat={(v) => String(v)}
        ariaLabel="t"
        emptyLabel="فاضي"
        emptyNote="مفيش بيانات كافية للمجال ده."
      />,
    )
    expect(container.querySelector("svg")).toBeTruthy()
    expect(container.textContent).toContain("مفيش بيانات كافية للمجال ده.")
    expect(container.textContent).not.toContain("فاضي")
    // axes/grid kept: y grid lines render
    expect(container.querySelectorAll("line").length).toBeGreaterThan(0)
  })

  it("renders an annotation as a dashed line with its label at the right edge", () => {
    const { container } = render(
      <LineChart
        datasets={baseDatasets}
        windowDays={30}
        offsetDays={0}
        yFormat={(v) => String(v)}
        ariaLabel="t"
        annotations={[{ value: 1500, label: "الحالي 15.00 ج.م", dashed: true }]}
      />,
    )
    const annotation = container.querySelector('[data-series="annotation"]')
    expect(annotation).toBeTruthy()
    const line = annotation!.querySelector("line")!
    expect(line.getAttribute("stroke-dasharray")).toBe("5 4")
    expect(container.textContent).toContain("الحالي 15.00 ج.م")
  })

  it("drag emits the expected day delta for a known pixel width", () => {
    const onPanBy = vi.fn()
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" onPanBy={onPanBy} />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg, 720)
    const dayWidth = 628 / 30 // plot width (720 - 74 - 18) over 30 days; rect.width == viewBox width
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 400 })
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 400 + dayWidth * 2 })
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 400 + dayWidth * 2 })
    expect(onPanBy).toHaveBeenCalledTimes(1)
    expect(onPanBy).toHaveBeenCalledWith(2)
  })

  it("drag emits a zero delta for a tiny move", () => {
    const onPanBy = vi.fn()
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" onPanBy={onPanBy} />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg, 720)
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 400 })
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 402 })
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 402 })
    expect(onPanBy).toHaveBeenCalledTimes(1)
    expect(onPanBy).toHaveBeenCalledWith(0)
  })

  it("tooltipFormat receives the measured plot width and height", () => {
    const tooltipFormat = vi.fn((_dataset: ChartDataset, _point: ChartPoint, _plot: ChartPlotSize) => ["extra"])
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={3} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" tooltipFormat={tooltipFormat} />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg, 720)
    act(() => {
      fireEvent.pointerMove(svg, { clientX: 74 })
    })
    const tooltip = container.querySelector('[data-testid="chart-tooltip"]')
    expect(tooltip).toBeTruthy()
    expect(tooltipFormat).toHaveBeenCalled()
    const plot = tooltipFormat.mock.calls[0]?.[2]
    expect(plot).toEqual({ width: 628, height: 282 })
  })

  it("does not contain NaN in any path d", () => {
    const datasets: ChartDataset[] = [
      { id: "a", label: "A", color: "red", kind: "area", points: [{ day: "2026-01-01", value: 0 }, { day: "2026-01-02", value: 5 }] },
      { id: "b", label: "B", color: "blue", kind: "bars", points: [{ day: "2026-01-01", value: 1 }, { day: "2026-01-02", value: 2 }] },
    ]
    const { container } = render(
      <LineChart datasets={datasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    const paths = container.querySelectorAll("path")
    for (const p of paths) {
      expect(p.getAttribute("d")).not.toContain("NaN")
    }
  })

  it("uses point label in tooltip and one day tick for 8 slot points/day", () => {
    const points = Array.from({ length: 8 }, (_, i) => ({
      day: "2026-08-01",
      value: (i + 1) * 1000,
      slot: i,
      label: `2026-08-01 ${String(i * 3).padStart(2, "0")}:00`,
    }))
    const datasets: ChartDataset[] = [{ id: "a", label: "A", color: "red", points }]
    const { container } = render(
      <LineChart datasets={datasets} windowDays={1} offsetDays={0} yFormat={(v) => `v:${v}`} ariaLabel="t" />,
    )
    const xLabels = Array.from(container.querySelectorAll("text"))
      .map((n) => n.textContent)
      .filter((t) => t === "08-01")
    expect(xLabels.length).toBe(1)
    const svg = container.querySelector("svg")!
    mockSvgRect(svg)
    act(() => {
      fireEvent.pointerMove(svg, { clientX: 74 })
    })
    const tooltip = container.querySelector('[data-testid="chart-tooltip"]')
    expect(tooltip).toBeTruthy()
    expect(tooltip!.textContent).toContain("2026-08-01 00:00")
    expect(tooltip!.textContent).not.toContain("2026-08-01\n")
  })

  it("daily series unchanged: tooltip shows day when no label", () => {
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={3} offsetDays={0} yFormat={(v) => `v:${v}`} ariaLabel="t" />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg)
    act(() => {
      fireEvent.pointerMove(svg, { clientX: 74 })
    })
    const tooltip = container.querySelector('[data-testid="chart-tooltip"]')
    expect(tooltip).toBeTruthy()
    expect(tooltip!.textContent).toContain("2026-01-01")
  })

  it("drag previews a local translation and resets on release", () => {
    const onPanBy = vi.fn()
    const { container } = render(
      <LineChart datasets={baseDatasets} windowDays={30} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" onPanBy={onPanBy} />,
    )
    const svg = container.querySelector("svg")!
    mockSvgRect(svg, 720)
    const dayWidth = 628 / 30
    const dragGroup = container.querySelector('g[clip-path="url(#line-chart-plot-clip)"] > g')!
    fireEvent.pointerDown(svg, { pointerId: 1, button: 0, clientX: 400 })
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 400 + dayWidth * 2 })
    expect(dragGroup.getAttribute("transform")).toContain("translate(")
    expect(dragGroup.getAttribute("transform")).not.toContain("translate(0, 0)")
    expect(dragGroup.getAttribute("transform")).not.toBe("translate(0, 0)")
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 400 + dayWidth * 2 })
    expect(dragGroup.getAttribute("transform")).toBe("translate(0, 0)")
    expect(onPanBy).toHaveBeenCalledTimes(1)
    expect(onPanBy).toHaveBeenCalledWith(2)
  })

  it("renders separate line paths for contiguous finite runs across NaN gaps", () => {
    const datasets: ChartDataset[] = [
      {
        id: "gap",
        label: "Gap",
        color: "red",
        kind: "line",
        points: [
          { day: "2026-01-01", value: 100 },
          { day: "2026-01-02", value: 200 },
          { day: "2026-01-03", value: Number.NaN },
          { day: "2026-01-04", value: 300 },
          { day: "2026-01-05", value: 400 },
        ],
      },
    ]
    const { container } = render(
      <LineChart datasets={datasets} windowDays={5} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    expect(container.querySelectorAll('[data-dataset-id="gap"] path[data-series="line"]').length).toBe(2)
  })

  it("does not stretch the plot when leading slots are missing", () => {
    const points = [
      ...Array.from({ length: 8 }, (_, i) => ({
        day: "2026-10-14",
        value: Number.NaN,
        slot: i,
        label: `2026-10-14 ${String(i * 3).padStart(2, "0")}:00`,
      })),
      ...Array.from({ length: 8 }, (_, i) => ({
        day: "2026-10-15",
        value: (i + 1) * 1000,
        slot: i,
        label: `2026-10-15 ${String(i * 3).padStart(2, "0")}:00`,
      })),
    ]
    const datasets: ChartDataset[] = [{ id: "a", label: "A", color: "red", points }]
    const { container } = render(
      <LineChart datasets={datasets} windowDays={2} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    const path = container.querySelector('path[data-series="line"]')
    expect(path).toBeTruthy()
    const d = path!.getAttribute("d")!
    // smoothPath emits "M x y" then "C c1x c1y c2x c2y x y" segments; collect every x coordinate
    const tokens = d.trim().split(/\s+/)
    const xs: number[] = []
    let i = 0
    while (i < tokens.length) {
      const cmd = tokens[i]!
      if (cmd === "M" || cmd === "L") {
        xs.push(Number(tokens[i + 1]))
        i += 3
      } else if (cmd === "C") {
        xs.push(Number(tokens[i + 1]), Number(tokens[i + 3]), Number(tokens[i + 5]))
        i += 7
      } else {
        i += 1
      }
    }
    expect(xs.length).toBeGreaterThan(0)
    const rightEdge = 74 + 628 // PAD.left + plot width (720 - 74 - 18)
    for (const x of xs) {
      expect(x).toBeLessThanOrEqual(rightEdge)
    }
  })

  it("omits bar rects for non-finite values", () => {
    const datasets: ChartDataset[] = [
      {
        id: "bars",
        label: "Bars",
        color: "blue",
        kind: "bars",
        points: [
          { day: "2026-01-01", value: 100 },
          { day: "2026-01-02", value: Number.NaN },
          { day: "2026-01-03", value: 300 },
        ],
      },
    ]
    const { container } = render(
      <LineChart datasets={datasets} windowDays={3} offsetDays={0} yFormat={(v) => String(v)} ariaLabel="t" />,
    )
    expect(container.querySelectorAll('[data-dataset-id="bars"] rect[data-series="bar"]').length).toBe(2)
  })
})
