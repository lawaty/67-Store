// @vitest-environment jsdom
import React from "react"
import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import GaugeBar from "./gauge-bar"
import { VIZ_TONE } from "./types"

afterEach(() => cleanup())

describe("GaugeBar", () => {
  it("renders label, value and max via formatValue; fill width 80% for value 4000 / max 5000; progressbar present with aria-valuenow 80", () => {
    const { container } = render(
      <GaugeBar
        value={4000}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    expect(container.textContent).toContain("الاستهلاك")
    expect(container.textContent).toContain("4000")
    const fill = container.querySelector('[data-testid="gauge-bar-fill"]') as HTMLElement
    expect(fill).toBeTruthy()
    expect(parseFloat(fill.style.width)).toBeCloseTo(80)
    const track = container.querySelector('[role="progressbar"]') as HTMLElement
    expect(track).toBeTruthy()
    expect(track.getAttribute("aria-valuenow")).toBe("80")
  })

  it("over-max: value 6000 / max 5000 → fill width 100%, over badge present with overLabel text, fill background contains the danger token (hsl(var(--danger))), aria-valuemax is 120", () => {
    const { container } = render(
      <GaugeBar
        value={6000}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    const fill = container.querySelector('[data-testid="gauge-bar-fill"]') as HTMLElement
    expect(fill).toBeTruthy()
    expect(parseFloat(fill.style.width)).toBeCloseTo(100)
    const over = container.querySelector('[data-testid="gauge-bar-over"]') as HTMLElement
    expect(over).toBeTruthy()
    expect(over.textContent).toBe("فوق السقف")
    expect(fill.style.background).toContain("hsl(var(--danger))")
    const track = container.querySelector('[role="progressbar"]') as HTMLElement
    expect(track.getAttribute("aria-valuemax")).toBe("120")
  })

  it("value 0 / max 5000 → fill width 0%, progressbar present, NO over badge", () => {
    const { container } = render(
      <GaugeBar
        value={0}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    const fill = container.querySelector('[data-testid="gauge-bar-fill"]') as HTMLElement
    expect(fill).toBeTruthy()
    expect(parseFloat(fill.style.width)).toBeCloseTo(0)
    const track = container.querySelector('[role="progressbar"]') as HTMLElement
    expect(track).toBeTruthy()
    expect(container.querySelector('[data-testid="gauge-bar-over"]')).toBeNull()
  })

  it("max 0 → empty branch: NO [role=\"progressbar\"], emptyLabel text present, value shows —", () => {
    const { container } = render(
      <GaugeBar
        value={100}
        max={0}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    expect(container.querySelector('[role="progressbar"]')).toBeNull()
    expect(container.textContent).toContain("مفيش بيانات لعرضها")
    expect(container.textContent).toContain("—")
    expect(container.querySelector('[data-testid="gauge-bar"]')).toBeTruthy()
  })

  it("non-empty render: exactly one gauge-bar root containing the track (value 4000 / max 5000)", () => {
    const { container } = render(
      <GaugeBar
        value={4000}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    const bars = container.querySelectorAll('[data-testid="gauge-bar"]')
    expect(bars.length).toBe(1)
    expect(bars[0].querySelector('[data-testid="gauge-bar-track"]')).toBeTruthy()
  })

  it("negative value / positive max → fill width 0%, no NaN anywhere in width style", () => {
    const { container } = render(
      <GaugeBar
        value={-10}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    const fill = container.querySelector('[data-testid="gauge-bar-fill"]') as HTMLElement
    expect(fill).toBeTruthy()
    const width = fill.style.width
    expect(width).not.toContain("NaN")
    expect(parseFloat(width)).toBeCloseTo(0)
  })

  it("aria: aria-valuetext contains both formatted values; default Arabic aria-label contains the label and formatted numbers; custom ariaLabel overrides it", () => {
    const { container, rerender } = render(
      <GaugeBar
        value={4000}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
      />,
    )
    const track = container.querySelector('[role="progressbar"]') as HTMLElement
    expect(track.getAttribute("aria-valuetext")).toContain("4000")
    expect(track.getAttribute("aria-valuetext")).toContain("5000")
    const ariaLabel = track.getAttribute("aria-label") || ""
    expect(ariaLabel).toContain("الاستهلاك")
    expect(ariaLabel).toContain("4000")
    expect(ariaLabel).toContain("5000")

    rerender(
      <GaugeBar
        value={4000}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
        ariaLabel="وصف مخصص"
      />,
    )
    const track2 = container.querySelector('[role="progressbar"]') as HTMLElement
    expect(track2.getAttribute("aria-label")).toBe("وصف مخصص")
  })

  it("custom overLabel and emptyLabel strings are respected", () => {
    const { container: c1 } = render(
      <GaugeBar
        value={6000}
        max={5000}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
        overLabel="تجاوز الحد"
      />,
    )
    const over = c1.querySelector('[data-testid="gauge-bar-over"]') as HTMLElement
    expect(over.textContent).toBe("تجاوز الحد")

    cleanup()
    const { container: c2 } = render(
      <GaugeBar
        value={100}
        max={0}
        label="الاستهلاك"
        formatValue={(v) => String(v)}
        emptyLabel="لا بيانات"
      />,
    )
    expect(c2.textContent).toContain("لا بيانات")
  })
})
