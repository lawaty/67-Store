// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ChartLegend } from "./chart-legend"
import type { ChartDataset } from "./types"

afterEach(() => cleanup())

const datasets: ChartDataset[] = [
  { id: "a", label: "A", color: "red", points: [] },
  { id: "b", label: "B", color: "blue", points: [] },
]

describe("ChartLegend", () => {
  it("renders buttons for datasets and toggles callback", () => {
    const onToggle = vi.fn()
    const { getByTestId } = render(<ChartLegend datasets={datasets} onToggle={onToggle} />)
    const a = getByTestId("chart-legend-a") as HTMLButtonElement
    const b = getByTestId("chart-legend-b") as HTMLButtonElement
    expect(a.getAttribute("aria-pressed")).toBe("true")
    expect(b.getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(a)
    expect(onToggle).toHaveBeenCalledWith("a")
  })

  it("renders hidden datasets in muted state with aria-pressed false", () => {
    const { getByTestId } = render(
      <ChartLegend datasets={datasets} hiddenIds={new Set(["b"])} onToggle={() => {}} />,
    )
    expect(getByTestId("chart-legend-a").getAttribute("aria-pressed")).toBe("true")
    expect(getByTestId("chart-legend-b").getAttribute("aria-pressed")).toBe("false")
    expect(getByTestId("chart-legend-b").className).toContain("opacity-40")
  })
})
