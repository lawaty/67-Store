// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest"
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import type { ProductActivityItemDto } from "@/api/contracts"
import { ProductHistorySection } from "./product-history-section"

afterEach(() => {
  cleanup()
})

const items: ProductActivityItemDto[] = [
  {
    id: "a1",
    kind: "ORDER_PAID",
    at: "2026-11-10T10:00:00.000Z",
    orderId: "o-1",
    value: 1000,
    currency: "USD",
    note: "paid note",
    actor: "admin",
  },
  {
    id: "a2",
    kind: "AVAILABLE",
    at: "2026-11-11T12:00:00.000Z",
    orderId: null,
    value: null,
    currency: null,
    note: null,
    actor: null,
  },
  {
    id: "a3",
    kind: "RESERVE_IN",
    at: "2026-11-09T08:00:00.000Z",
    orderId: "o-2",
    value: 500,
    currency: "USD",
    note: "reserve note",
    actor: "system",
  },
  {
    id: "a4",
    kind: "COST_CHANGED",
    at: "2026-11-08T08:00:00.000Z",
    orderId: null,
    value: 1500,
    currency: "USDT",
    note: null,
    actor: null,
  },
]

describe("ProductHistorySection", () => {
  it("renders kind labels and order ids from a mixed items array", () => {
    render(<ProductHistorySection productId="p1" items={items} />)
    expect(screen.getAllByText("تم دفع الطلب").length).toBeGreaterThan(0)
    expect(screen.getAllByText("اللعبة متاحة للدفع").length).toBeGreaterThan(0)
    expect(screen.getAllByText("إيداع في الاحتياطي").length).toBeGreaterThan(0)
    expect(screen.getAllByText("o-1").length).toBeGreaterThan(0)
    expect(screen.getAllByText("o-2").length).toBeGreaterThan(0)
  })

  it("narrows rows via the group filter", () => {
    render(<ProductHistorySection productId="p1" items={items} />)
    const select = screen.getByRole("combobox") as HTMLSelectElement
    fireEvent.change(select, { target: { value: "orders" } })
    expect(screen.getAllByText("تم دفع الطلب").length).toBeGreaterThan(0)
    expect(screen.queryByText("اللعبة متاحة للدفع")).toBeNull()
  })

  it("search matches note and order id", () => {
    render(<ProductHistorySection productId="p1" items={items} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "reserve note" } })
    expect(screen.getAllByText("إيداع في الاحتياطي").length).toBeGreaterThan(0)
    expect(screen.queryByText("تم دفع الطلب")).toBeNull()

    fireEvent.change(input, { target: { value: "o-1" } })
    expect(screen.getAllByText("تم دفع الطلب").length).toBeGreaterThan(0)
  })

  it("shows empty message when items is empty", () => {
    render(<ProductHistorySection productId="p1" items={[]} />)
    expect(screen.getByText("لا توجد نشاطات بعد.")).toBeTruthy()
  })

  it("renders a COST_CHANGED row with non-ISO currency without throwing", () => {
    render(<ProductHistorySection productId="p1" items={items} />)
    expect(screen.getAllByText(/USDT/).length).toBeGreaterThan(0)
  })

  it("is sorted desc by default (first row is newest)", () => {
    const { container } = render(<ProductHistorySection productId="p1" items={items} />)
    const firstRow = container.querySelector("tbody tr")
    expect(firstRow?.textContent).toContain("اللعبة متاحة للدفع")
  })
})
