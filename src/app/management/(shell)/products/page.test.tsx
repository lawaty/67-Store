// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

vi.mock("@/frontend/admin", () => ({
  adminGet: vi.fn(),
}))

vi.mock("../actions", () => ({
  refreshCatalogue: vi.fn(),
  priceAllCatalogue: vi.fn(),
}))

vi.mock("./price-all-button", () => ({
  PriceAllButton: () => <button data-testid="price-all-button-mock">تسعير الكل حسب التوصية</button>,
}))

vi.mock("@/app/submit-button", () => ({
  SubmitButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}))

import { adminGet } from "@/frontend/admin"
import { refreshCatalogue } from "../actions"
import ProductsPage from "./page"

const products = [
  {
    id: "p1",
    name: "منتج ألف",
    costValue: 1500,
    cost: { value: 150, currency: "USD" },
    change: null,
    changeYesterday: null,
    active: true,
    buyable: true,
    unavailableReason: null,
    fundingGapValue: 0,
    syncedAt: "2026-11-10T10:00:00Z",
    sampledAt: "2026-11-10T10:00:00Z",
  },
  {
    id: "p2",
    name: "منتج باء",
    costValue: null,
    cost: { value: 250, currency: "USD" },
    change: null,
    changeYesterday: null,
    active: false,
    buyable: false,
    unavailableReason: "inactive",
    fundingGapValue: 0,
    syncedAt: "2026-11-10T09:00:00Z",
    sampledAt: null,
  },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("ProductsPage", () => {
  it("renders heading, toolbar actions, and passes rows to table", async () => {
    vi.mocked(adminGet).mockResolvedValue({ products })

    render(await ProductsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByRole("heading", { name: "المنتجات" })).toBeTruthy()
    expect(screen.getByText("آخر مزامنة")).toBeTruthy()
    expect(screen.getByTestId("price-all-button-mock")).toBeTruthy()
    expect(screen.getByRole("button", { name: /مزامنة الكتالوج الآن/ })).toBeTruthy()
    expect(screen.getAllByRole("link", { name: "فتح تفاصيل منتج ألف" }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole("link", { name: "فتح تفاصيل منتج باء" }).length).toBeGreaterThan(0)
  })

  it("renders three stat cards with totals and movement", async () => {
    vi.mocked(adminGet).mockResolvedValue({ products })

    const { container } = render(await ProductsPage({ searchParams: Promise.resolve({}) }))

    const statsGrid = container.querySelector(".mt-4.grid.grid-cols-2.gap-3.xl\\:grid-cols-3")
    expect(statsGrid).toBeTruthy()
    const cards = Array.from(statsGrid?.querySelectorAll(":scope > .card") ?? [])
    expect(cards).toHaveLength(3)
    expect(cards[0]?.textContent).toContain("إجمالي المنتجات")
    expect(cards[1]?.textContent).toContain("قابل للشراء")
    expect(cards[2]?.textContent).toContain("حركة التكلفة")
    expect(screen.getByText("نشط 1 · غير نشط 1")).toBeTruthy()
    expect(screen.getByText("من إجمالي 2")).toBeTruthy()
  })

  it("submits the catalogue sync form through refreshCatalogue", async () => {
    vi.mocked(adminGet).mockResolvedValue({ products })

    render(await ProductsPage({ searchParams: Promise.resolve({}) }))

    const button = screen.getByRole("button", { name: /مزامنة الكتالوج الآن/ })
    const form = button.closest("form")
    expect(form).toBeTruthy()

    fireEvent.submit(form!)

    await waitFor(() => expect(refreshCatalogue).toHaveBeenCalled())
  })

  it("renders empty state without KPI tiles when no products", async () => {
    vi.mocked(adminGet).mockResolvedValue({ products: [] })

    render(await ProductsPage({ searchParams: Promise.resolve({}) }))

    expect(screen.getByText("مفيش منتجات بعد. اضغط مزامنة الكتالوج.")).toBeTruthy()
    expect(screen.queryByText("إجمالي المنتجات")).toBeNull()
  })

  it("renders price-all result and error messages", async () => {
    vi.mocked(adminGet).mockResolvedValue({ products })

    const { unmount } = render(await ProductsPage({ searchParams: Promise.resolve({ ok: "priced-all" }) }))
    expect(screen.getByTestId("price-all-result").textContent).toContain("تم تسعير كل المنتجات")
    unmount()

    render(await ProductsPage({ searchParams: Promise.resolve({ error: "priced-all" }) }))
    expect(screen.getByTestId("price-all-error").textContent).toContain("تعذّر تسعير كل المنتجات")
  })
})
