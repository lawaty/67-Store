// @vitest-environment jsdom
import React from "react"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import ProductWeeklyMargins from "./product-weekly-margins"

afterEach(() => cleanup())

describe("ProductWeeklyMargins", () => {
  it("renders rows with product, week start, and formatted margin", () => {
    const { container } = render(
      <ProductWeeklyMargins
        rows={[
          { productId: "prod-1", weekStart: "2026-12-01", marginUsdValue: 12500 },
          { productId: "prod-2", weekStart: "2026-12-08", marginUsdValue: -3500 },
        ]}
      />,
    )

    expect(container.textContent).toContain("prod-1")
    expect(container.textContent).toContain("prod-2")
    expect(container.textContent).toContain("2026-12-01")
    expect(container.textContent).toContain("2026-12-08")
    // 12500 milli-USD = $12.50, -3500 milli-USD = $-3.50
    expect(container.textContent).toContain("12.50")
    expect(container.textContent).toContain("-3.50")
    expect(screen.getByRole("table")).toBeTruthy()
  })

  it("renders empty state when there are no rows", () => {
    const { container } = render(<ProductWeeklyMargins rows={[]} />)

    expect(container.textContent).toContain("لا توجد هوامش أسبوعية بعد.")
    expect(container.querySelector("table")).toBeNull()
  })

  it("shows product name when a name map is provided, otherwise productId", () => {
    const { container } = render(
      <ProductWeeklyMargins
        rows={[{ productId: "prod-1", weekStart: "2026-12-01", marginUsdValue: 1000 }]}
        productNameById={{ "prod-1": "UC 60" }}
      />,
    )

    expect(container.textContent).toContain("UC 60")
    expect(container.textContent).not.toContain("prod-1")
  })
})
