/* @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { AdminProductDto } from "@/api/contracts"
import { ProductListTable } from "./product-list-table"

afterEach(() => cleanup())

function makeProduct(overrides: Partial<AdminProductDto> & { id: string; name: string }): AdminProductDto {
  return {
    id: overrides.id,
    name: overrides.name,
    cost: overrides.cost ?? { value: 100, currency: "USD" },
    active: overrides.active ?? true,
    syncedAt: overrides.syncedAt ?? "2026-11-10T10:00:00Z",
    buyable: overrides.buyable ?? true,
    fundingGapValue: overrides.fundingGapValue ?? 0,
    unavailableReason: overrides.unavailableReason ?? null,
    costValue: Object.prototype.hasOwnProperty.call(overrides, "costValue")
      ? (overrides.costValue as number | null)
      : 1000,
    change: Object.prototype.hasOwnProperty.call(overrides, "change")
      ? (overrides.change as AdminProductDto["change"])
      : null,
    changeYesterday: null,
    sampledAt: overrides.sampledAt ?? "2026-11-10T10:00:00Z",
  }
}

const products: AdminProductDto[] = [
  makeProduct({
    id: "p1",
    name: "منتج ألف",
    costValue: 1500,
    change: { basis: "raw", percent: 10, deltaValue: 10 },
    buyable: true,
  }),
  makeProduct({
    id: "p2",
    name: "منتج باء",
    costValue: 500,
    change: { basis: "raw", percent: -5, deltaValue: -5 },
    buyable: false,
    unavailableReason: "inactive",
  }),
  makeProduct({
    id: "p3",
    name: "منتج جيم",
    costValue: 2500,
    change: { basis: "raw", percent: 0, deltaValue: 0 },
    buyable: true,
  }),
]

describe("ProductListTable", () => {
  it("renders rows and product detail links", () => {
    render(<ProductListTable products={products} />)
    expect(screen.getAllByText("منتج ألف").length).toBeGreaterThan(0)
    expect(screen.getAllByText("منتج باء").length).toBeGreaterThan(0)
    expect(screen.getAllByText("منتج جيم").length).toBeGreaterThan(0)
    const links = screen.getAllByRole("link", { name: "فتح تفاصيل منتج ألف" })
    expect(links.length).toBeGreaterThan(0)
    expect(links[0].getAttribute("href")).toBe("/management/products/p1")
  })

  it("filters by name search", () => {
    render(<ProductListTable products={products} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "ألف" } })
    expect(screen.getAllByText("منتج ألف").length).toBeGreaterThan(0)
    expect(screen.queryByText("منتج باء")).toBeNull()
    expect(screen.queryByText("منتج جيم")).toBeNull()
  })

  it("narrows by availability filter", () => {
    render(<ProductListTable products={products} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const availability = selects.find((s) => Array.from(s.options).some((o) => o.value === "unavailable"))
    expect(availability).toBeTruthy()
    fireEvent.change(availability!, { target: { value: "unavailable" } })
    expect(screen.queryByText("منتج ألف")).toBeNull()
    expect(screen.getAllByText("منتج باء").length).toBeGreaterThan(0)
    expect(screen.queryByText("منتج جيم")).toBeNull()
  })

  it("sorts by cost when cost header clicked", () => {
    render(<ProductListTable products={products} />)
    const costTh = screen.getByText("التكلفة (USDT)").closest("th")!
    // initial sort is name asc; click cost => asc by sortValue (500,1500,2500)
    fireEvent.click(costTh)
    const firstNames = Array.from(document.querySelectorAll(".table-desktop tbody td:first-child .relative.z-10, .table-desktop tbody td:first-child span.relative"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(firstNames[0]).toContain("منتج باء")
    expect(firstNames[2]).toContain("منتج جيم")
    // click again => desc
    fireEvent.click(costTh)
    const descNames = Array.from(document.querySelectorAll(".table-desktop tbody td:first-child .relative.z-10, .table-desktop tbody td:first-child span.relative"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(descNames[0]).toContain("منتج جيم")
  })

  it("scopes the name overlay link to its cell", () => {
    const { container } = render(<ProductListTable products={products} />)
    const link = container.querySelector("td a[href^='/management/products/']") as HTMLAnchorElement | null
    expect(link).toBeTruthy()
    const td = link!.closest("td")
    expect(td).toBeTruthy()
    expect(td!.className).toContain("relative")
  })

  it("renders mobile card content when renderCard provided", () => {
    const { container } = render(<ProductListTable products={products} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(container.querySelector(".table-cards")!.textContent).toContain("منتج ألف")
  })
})
