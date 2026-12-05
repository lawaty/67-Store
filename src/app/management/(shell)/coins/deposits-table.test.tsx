// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { TreasuryDashboardDto } from "@/api/contracts"
import { DepositsTable } from "./deposits-table"

afterEach(() => cleanup())

type Deposit = TreasuryDashboardDto["deposits"][number]

const deposits: Deposit[] = [
  { id: "d1", clientId: "client-a", currency: "USD", amountValue: 1000, rateValue: 10, coins: 5, wacEgpValue: 5, egpValue: 50, createdAt: "2026-11-10" },
  { id: "d2", clientId: "client-b", currency: "USD", amountValue: 2000, rateValue: 12, coins: 10, wacEgpValue: 6, egpValue: 120, createdAt: "2026-11-09" },
]

describe("DepositsTable", () => {
  it("renders rows", () => {
    render(<DepositsTable deposits={deposits} />)
    // coins values render
    expect(screen.getAllByText("5").length).toBeGreaterThan(0)
    expect(screen.getAllByText("10").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<DepositsTable deposits={deposits} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "client-b" } })
    expect(screen.getAllByText("10").length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("5")
  })

  it("sorts by coins", () => {
    render(<DepositsTable deposits={deposits} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("العملات"))!
    fireEvent.click(th)
    const coins = Array.from(document.querySelectorAll("tbody td:nth-child(4)"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(coins[0]).toContain("5")
  })

  it("renders mobile cards", () => {
    const { container } = render(<DepositsTable deposits={deposits} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
  })

  it("renders empty state", () => {
    const { container } = render(<DepositsTable deposits={[]} />)
    expect(container.textContent).toContain("مفيش عمليات شراء")
  })
})
