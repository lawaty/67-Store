// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { TreasuryOperation } from "./treasury-operations-table"

vi.mock("./actions", () => ({ rollbackFunding: vi.fn() }))
vi.mock("@/app/submit-button", () => ({
  SubmitButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}))

import { TreasuryOperationsTable } from "./treasury-operations-table"

afterEach(() => cleanup())

const operations: TreasuryOperation[] = [
  { key: "f1", createdAt: "2026-11-10", type: "تمويل", id: "f1", usdtInValue: 1000, usdtOutValue: null, egpValue: 5000, wacEgpValue: 5 },
  { key: "c1", createdAt: "2026-11-09", type: "خصم طلب", usdtInValue: null, usdtOutValue: 200, egpValue: 1000, wacEgpValue: 5 },
]

describe("TreasuryOperationsTable", () => {
  it("renders rows", () => {
    render(<TreasuryOperationsTable operations={operations} />)
    expect(screen.getAllByText("تمويل").length).toBeGreaterThan(0)
    expect(screen.getAllByText("خصم طلب").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<TreasuryOperationsTable operations={operations} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "تمويل" } })
    expect(screen.getAllByText("تمويل").length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("خصم طلب")
  })

  it("narrows by type filter", () => {
    render(<TreasuryOperationsTable operations={operations} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const typeFilter = selects.find((s) => Array.from(s.options).some((o) => o.value === "consumption"))
    expect(typeFilter).toBeTruthy()
    fireEvent.change(typeFilter!, { target: { value: "consumption" } })
    const tbody2 = document.querySelector("tbody")!
    expect(tbody2.textContent).not.toContain("تمويل")
    expect(tbody2.textContent).toContain("خصم طلب")
  })

  it("sorts by date", () => {
    render(<TreasuryOperationsTable operations={operations} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("التاريخ"))!
    // initial desc: funding first; click => asc: consumption first
    fireEvent.click(th)
    const types = Array.from(document.querySelectorAll("tbody td:nth-child(2)"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(types[0]).toContain("خصم طلب")
  })

  it("renders mobile cards and rollback action", () => {
    const { container } = render(<TreasuryOperationsTable operations={operations} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(screen.getAllByRole("button", { name: /تراجع/ }).length).toBeGreaterThan(0)
  })

  it("renders empty state", () => {
    const { container } = render(<TreasuryOperationsTable operations={[]} />)
    expect(container.textContent).toContain("مفيش عمليات")
  })
})
