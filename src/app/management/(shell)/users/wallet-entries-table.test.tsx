// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import type { WalletEntryDto } from "@/api/contracts"
import { WalletEntriesTable } from "./wallet-entries-table"

afterEach(() => cleanup())

const entries: WalletEntryDto[] = [
  { id: "e1", amount: 10, reason: "إضافة", createdAt: "2026-11-10T10:00:00Z" },
  { id: "e2", amount: -5, reason: "خصم", createdAt: "2026-11-09T10:00:00Z" },
]

describe("WalletEntriesTable", () => {
  it("renders rows", () => {
    render(<WalletEntriesTable entries={entries} />)
    expect(screen.getAllByText("إضافة").length).toBeGreaterThan(0)
    expect(screen.getAllByText("خصم").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<WalletEntriesTable entries={entries} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "إضافة" } })
    expect(screen.getAllByText("إضافة").length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("خصم")
  })

  it("sorts by date (newest first initially)", () => {
    render(<WalletEntriesTable entries={entries} />)
    const firstAmount = document.querySelector("tbody tr:first-child td:first-child")?.textContent
    expect(firstAmount).toContain("+10")
  })

  it("renders mobile cards", () => {
    const { container } = render(<WalletEntriesTable entries={entries} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
  })

  it("renders empty state", () => {
    const { container } = render(<WalletEntriesTable entries={[]} />)
    expect(container.textContent).toContain("مفيش حركات بعد.")
  })
})
