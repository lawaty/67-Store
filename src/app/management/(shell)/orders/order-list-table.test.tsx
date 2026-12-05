// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminOrderRowDto } from "@/api/contracts"

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock("./actions", () => ({ applyOrderAction: vi.fn() }))

vi.mock("@/app/submit-button", () => ({
  SubmitButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}))

import { OrderListTable } from "./order-list-table"

afterEach(() => cleanup())

function makeOrder(overrides: Partial<AdminOrderRowDto> & { id: string; token: string }): AdminOrderRowDto {
  return {
    id: overrides.id,
    token: overrides.token,
    user: overrides.user ?? { id: "u1", username: "أحمد", email: "a@test.com" },
    profile: overrides.profile ?? { game: "ml", userId: "123", serverId: "456" },
    productName: overrides.productName ?? "منتج",
    player: overrides.player ?? { userId: "123", serverId: "456" },
    price: overrides.price ?? { value: 1000, currency: "USD" },
    discountValue: Object.prototype.hasOwnProperty.call(overrides, "discountValue")
      ? (overrides.discountValue as number | null)
      : null,
    costValue: Object.prototype.hasOwnProperty.call(overrides, "costValue")
      ? (overrides.costValue as number | null)
      : null,
    costUsdtValue: Object.prototype.hasOwnProperty.call(overrides, "costUsdtValue")
      ? (overrides.costUsdtValue as number | null)
      : null,
    coinsCharged: overrides.coinsCharged ?? null,
    status: overrides.status ?? "CREATED",
    source: overrides.source ?? "STOREFRONT",
    createdAt: overrides.createdAt ?? "2026-11-10T10:00:00Z",
  }
}

const rows: AdminOrderRowDto[] = [
  makeOrder({ id: "o1", token: "aaaaaaaa1111", productName: "منتج ألف", status: "PAID", source: "STOREFRONT" }),
  makeOrder({ id: "o2", token: "bbbbbbbb2222", productName: "منتج باء", status: "DELIVERED", source: "MANUAL", user: { id: null, username: "ضيف", email: null } }),
]

describe("OrderListTable", () => {
  it("renders rows", () => {
    render(<OrderListTable rows={rows} />)
expect(screen.getAllByText("منتج ألف").length).toBeGreaterThan(0)
    expect(screen.getAllByText("منتج باء").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<OrderListTable rows={rows} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "aaaaaaaa" } })
    expect(screen.getAllByText(/aaaaaaaa/i).length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("منتج باء")
  })

  it("narrows by status filter", () => {
    render(<OrderListTable rows={rows} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const status = selects.find((s) => Array.from(s.options).some((o) => o.value === "PAID"))
    expect(status).toBeTruthy()
    fireEvent.change(status!, { target: { value: "PAID" } })
    expect(screen.getAllByText("منتج ألف").length).toBeGreaterThan(0)
    expect(screen.queryByText("منتج باء")).toBeNull()
  })

  it("renders mobile card", () => {
    const { container } = render(<OrderListTable rows={rows} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(container.querySelector(".table-cards")!.textContent).toContain("منتج ألف")
  })

  it("renders empty state", () => {
    const { container } = render(<OrderListTable rows={[]} />)
    expect(container.textContent).toContain("مفيش نتائج مطابقة.")
  })
})
