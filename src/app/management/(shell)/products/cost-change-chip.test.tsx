// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"

import { CostChangeChip } from "./cost-change-chip"

afterEach(() => {
  cleanup()
})

const RAW_TITLE =
  "التغيّر المطلق مقارنة بالعيّنة السابقة بالملي دولار على أساس التكلفة الخام من المزوّد (1 سنت = 10 ملي دولار)"
const ROUNDED_TITLE =
  "التغيّر المطلق مقارنة بالعيّنة السابقة بالملي دولار على أساس السنتات المقرّبة (1 سنت = 10 ملي دولار؛ لا تتوفر تكلفة خام للعيّنتين)"
const NO_PREVIOUS_TITLE = "لا توجد عيّنة سابقة للمقارنة"

describe("CostChangeChip", () => {
  it("renders an em dash with a no-previous tooltip when change is null", () => {
    const { container } = render(<CostChangeChip change={null} />)
    const span = container.querySelector("span")
    expect(span?.textContent).toBe("—")
    expect(span?.getAttribute("title")).toBe(NO_PREVIOUS_TITLE)
  })

  it("renders milli-USD and percentage for a raw-basis change", () => {
    const { container } = render(
      <CostChangeChip change={{ basis: "raw", percent: 14, deltaValue: 3}} />,
    )
    const span = container.querySelector("span")
    expect(span?.textContent).toBe("▲ 3 mUSDT (0.14%)")
    expect(span?.getAttribute("title")).toBe(RAW_TITLE)
    expect(span?.getAttribute("dir")).toBe("ltr")
    expect(span?.className).toContain("whitespace-nowrap")
  })

  it("renders milli-USD and percentage for a rounded-basis change", () => {
    const { container } = render(
      <CostChangeChip change={{ basis: "rounded", percent: 45, deltaValue: 1 }} />,
    )
    const span = container.querySelector("span")
    expect(span?.textContent).toBe("▲ 10 mUSDT (0.45%)")
    expect(span?.getAttribute("title")).toBe(ROUNDED_TITLE)
  })

  it("renders a down arrow and absolute value for a decrease without a minus sign", () => {
    const { container } = render(
      <CostChangeChip change={{ basis: "raw", percent: -125, deltaValue: -25}} />,
    )
    const text = container.querySelector("span")?.textContent ?? ""
    expect(text).toBe("▼ 25 mUSDT (1.25%)")
    expect(text).not.toContain("-")
  })

  it("renders no arrow and unsigned zero for an unchanged cost", () => {
    const { container } = render(
      <CostChangeChip change={{ basis: "rounded", percent: 0, deltaValue: 0 }} />,
    )
    expect(container.querySelector("span")?.textContent).toBe("0 mUSDT (0.00%)")
  })

  it("never renders a minus sign in any chip text", () => {
    const cases: Array<{ change: Parameters<typeof CostChangeChip>[0]["change"] }> = [
      { change: { basis: "raw", percent: -14, deltaValue: -3} },
      { change: { basis: "rounded", percent: -45, deltaValue: -1 } },
      { change: { basis: "rounded", percent: -125, deltaValue: -25 } },
    ]

    for (const { change } of cases) {
      const { container, unmount } = render(<CostChangeChip change={change} />)
      expect(container.querySelector("span")?.textContent ?? "").not.toContain("-")
      unmount()
    }
  })
})
