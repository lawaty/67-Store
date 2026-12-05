// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminUserOrderDto } from "@/api/contracts"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

import { UserOrdersTable } from "./user-orders-table"

afterEach(() => cleanup())

const orders: AdminUserOrderDto[] = [
  {
    token: "aaaaaaaa-1111",
    status: "PAID",
    productName: "منتج ألف",
    game: "mlbb",
    userId: "123",
    serverId: "456",
    price: { value: 1000, currency: "USD" },
    createdAt: "2026-11-10T10:00:00Z",
  },
  {
    token: "bbbbbbbb-2222",
    status: "DELIVERED",
    productName: "منتج باء",
    game: "mlbb",
    userId: "789",
    serverId: "012",
    price: { value: 500, currency: "USD" },
    createdAt: "2026-11-09T10:00:00Z",
  },
]

describe("UserOrdersTable", () => {
  it("renders rows", () => {
    render(<UserOrdersTable orders={orders} />)
    expect(screen.getAllByText("منتج ألف").length).toBeGreaterThan(0)
    expect(screen.getAllByText("منتج باء").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<UserOrdersTable orders={orders} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "ألف" } })
    expect(screen.getAllByText("منتج ألف").length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("منتج باء")
  })

  it("narrows by status filter", () => {
    render(<UserOrdersTable orders={orders} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const statusFilter = selects.find((s) => Array.from(s.options).some((o) => o.value === "DELIVERED"))
    expect(statusFilter).toBeTruthy()
    fireEvent.change(statusFilter!, { target: { value: "DELIVERED" } })
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("منتج ألف")
    expect(tbody.textContent).toContain("منتج باء")
  })

  it("sorts by date (newest first initially)", () => {
    render(<UserOrdersTable orders={orders} />)
    const first = document.querySelector("tbody tr:first-child")?.textContent
    expect(first).toContain("ألف")
  })

  it("renders mobile cards", () => {
    const { container } = render(<UserOrdersTable orders={orders} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
  })

  it("renders empty state", () => {
    const { container } = render(<UserOrdersTable orders={[]} />)
    expect(container.textContent).toContain("لا توجد طلبات")
  })
})
