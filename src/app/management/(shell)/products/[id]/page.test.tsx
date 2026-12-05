// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"
import { ApiError } from "@/frontend/api"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND")
  }),
}))

const productCostTrendProps: Array<{ windows: readonly unknown[] }> = []
vi.mock("./product-cost-trend", () => ({
  default: (props: { windows: readonly unknown[] }) => {
    productCostTrendProps.push(props)
    return <div data-testid="product-cost-trend" />
  },
}))

const sellPriceSectionProps: Array<{ sellPrices?: unknown; costValue?: number }> = []
vi.mock("./sell-price-section", () => ({
  ProductSellPriceSection: (props: { sellPrices?: unknown; costValue?: number }) => {
    sellPriceSectionProps.push(props)
    return <div data-testid="sell-price-section" />
  },
}))

const adminGetMock = vi.fn()
const adminGetOptionalMock = vi.fn(async (path: string) => {
  try {
    return await adminGetMock(path)
  } catch (error) {
    if (error instanceof ApiError) return null
    throw error
  }
})

vi.mock("@/frontend/admin", () => ({
  adminGet: (path: string) => adminGetMock(path),
  adminGetOptional: (path: string) => adminGetOptionalMock(path),
}))

import ProductDetailPage from "./page"

const product = {
  id: "p1",
  name: "منتج ألف",
  costValue: 1500,
  cost: { value: 1500, currency: "USD" },
  change: null,
  active: true,
  buyable: true,
  unavailableReason: null,
  fundingGapValue: 0,
  syncedAt: "2026-11-10T10:00:00Z",
  sampledAt: "2026-11-10T10:00:00Z",
}

function w(windowStart: string, minValue: number, avgValue: number, maxValue: number, currentValue: number, updatedAt = windowStart, sampleCount = 5) {
  return { windowStart, windowSeconds: 21600, minValue, avgValue, maxValue, currentValue, sampleCount, updatedAt }
}

const stats = {
  productId: "p1",
  currency: "USD",
  monthStart: "2026-10-31T22:00:00.000Z",
  lifetime: { orders: 1234, cogsValue: 567800, profitValue: 123400, cogsEgpValue: 25551000, profitEgpValue: 5553000 },
  thisMonth: { orders: 56, cogsValue: 78900, profitValue: 12340, cogsEgpValue: 3550500, profitEgpValue: 555300 },
}

const tierRecommended = (costValue: number, markupValue: number) => ({
  costValue,
  reserveValue: 0,
  markupValue,
  priceValue: costValue + markupValue,
  reservePercent: 0,
  profitPercent: Math.round((markupValue * 10000) / costValue),
})

const pricingView = {
  productId: "p1",
  pricing: { markupMultiplierPercent: 10000, markupAdjustmentPercent: 0, guardExempt: false },
  maxEffectivePercent: 20000,
  egpRate: 48.5,
  guard: { passThroughPercent: 1000, capPercent: 1500, floorPercent: 500, baseReservePercent: 500, marketEgpPerUsdtValue: 4800, wacEgpPerUsdtValue: 4700, guardPercent: 0 },
  tiers: [
    { key: "base", title: "أساسي", coins: 0, layer: "base", resolvedPercent: 1000, effectivePercent: 1000, price: { value: 1100, currency: "USD" }, egp: { value: 48000, currency: "EGP" }, coinsOut: 1, trace: { v: 1, inputs: { costValue: 1000, resolvedPercent: 1000, markupLayer: "base", markupMultiplierPercent: 10000, markupAdjustmentPercent: 0, guardPercent: 0, maxEffectivePercent: 20000 }, steps: [], effectivePercent: 1000, finalPriceValue: 1100, guardSurchargeValue: 0 }, recommended: tierRecommended(1000, 100) },
    { key: "vip", title: "VIP", coins: 10, layer: "vip", resolvedPercent: 900, effectivePercent: 900, price: { value: 1090, currency: "USD" }, egp: { value: 43200, currency: "EGP" }, coinsOut: 2, trace: { v: 1, inputs: { costValue: 1000, resolvedPercent: 900, markupLayer: "vip", markupMultiplierPercent: 10000, markupAdjustmentPercent: 0, guardPercent: 0, maxEffectivePercent: 20000 }, steps: [], effectivePercent: 900, finalPriceValue: 1090, guardSurchargeValue: 0 }, recommended: tierRecommended(1000, 90) },
  ],
}

const emptySellPrices = { costValue: 1500, currency: "USD", prices: [] as const }

const confirmedSellPrices = {
  costValue: 1500,
  currency: "USD",
  prices: [
    { levelKey: "base", costValue: 1000, reservePercent: 0, profitPercent: 1000, reserveValue: 0, profitValue: 100, priceValue: 1100, currency: "USD", confirmedAt: "2026-11-10T10:00:00Z" },
  ],
}

function mockPage(overrides: Partial<Record<"pricing" | "sellPrices" | "stats", unknown>> = {}) {
  const read = (key: "pricing" | "sellPrices" | "stats", fallback: unknown): unknown => {
    if (!(key in overrides)) return fallback
    if (overrides[key] === "fail") throw new ApiError(500, "fail")
    return overrides[key]
  }
  adminGetMock.mockImplementation(async (path: string) => {
    if (path === "/api/admin/products") return { products: [product] }
    if (path.startsWith("/api/admin/products/p1/history")) return { samples: [], windows: [w("2026-11-10T06:00:00Z", 1400, 1450, 1500, 1500, "2026-11-10T10:00:00Z", 7)] }
    if (path === "/api/admin/products/p1/pricing") return read("pricing", pricingView)
    if (path === "/api/admin/products/p1/sell-prices") return read("sellPrices", confirmedSellPrices)
    if (path === "/api/admin/products/p1/stats") return read("stats", stats)
    if (path === "/api/admin/products/p1/reserve") return null
    throw new Error(`unexpected path: ${path}`)
  })
}

afterEach(() => {
  cleanup()
  sellPriceSectionProps.length = 0
  productCostTrendProps.length = 0
  vi.clearAllMocks()
})

async function renderPage(searchParams: Record<string, string> = {}) {
  return render(
    await ProductDetailPage({
      params: Promise.resolve({ id: "p1" }),
      searchParams: Promise.resolve(searchParams),
    }),
  )
}

describe("ProductDetailPage", () => {
  it("renders the four hero containers with USD and EGP amounts", async () => {
    mockPage()
    const { container } = await renderPage()
    const grid = container.querySelector(".kpi-grid") as HTMLElement
    const hero = within(grid)

    expect(hero.getByText("الطلبات")).toBeTruthy()
    expect(hero.getByText("تكلفة المنتج")).toBeTruthy()
    expect(hero.getByText("الربح")).toBeTruthy()
    expect(hero.getByText("إحصاءات نافذة التكلفة")).toBeTruthy()
    expect(hero.getAllByText("الإجمالي").length).toBe(3)
    expect(hero.getAllByText("هذا الشهر").length).toBe(3)

    expect(hero.getByText("1234")).toBeTruthy()
    expect(hero.getByText("56")).toBeTruthy()
    expect(hero.getByText("567.80 USDT")).toBeTruthy()
    expect(hero.getByText("25,551.00 EGP")).toBeTruthy()
    expect(hero.getByText("78.90 USDT")).toBeTruthy()
    expect(hero.getByText("3,550.50 EGP")).toBeTruthy()
    expect(hero.getByText("123.40 USDT")).toBeTruthy()
    expect(hero.getByText("5,553.00 EGP")).toBeTruthy()
    expect(hero.getByText("12.34 USDT")).toBeTruthy()
    expect(hero.getByText("555.30 EGP")).toBeTruthy()

    expect(hero.getByText("الحد الأدنى")).toBeTruthy()
    expect(hero.getByText("الحد الأعلى")).toBeTruthy()
    expect(hero.getByText("المتوسط")).toBeTruthy()
    expect(hero.getByText("الحالي")).toBeTruthy()
    expect(hero.getByText("عدد السجلات")).toBeTruthy()
    expect(hero.getByText("7")).toBeTruthy()
    expect(hero.getByText("آخر تحديث")).toBeTruthy()
    expect(hero.getAllByText("1.50 USDT").length).toBeGreaterThan(0)
  })

  it("renders em-dashes for the stats numbers when the stats fetch fails", async () => {
    mockPage({ stats: "fail" })
    const { container } = await renderPage()
    const grid = container.querySelector(".kpi-grid") as HTMLElement
    expect(grid.textContent).toContain("تكلفة المنتج")
    expect(grid.textContent).not.toContain("1234")
    expect(grid.textContent).not.toContain("567.80")
    expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(6)
    expect(within(grid).getByText("7")).toBeTruthy()
  })

  it("keeps the chart full width directly below the hero", async () => {
    mockPage()
    const { container } = await renderPage()
    const chart = container.querySelector(".chart-card")
    expect(chart).toBeTruthy()
    expect(container.querySelector(".xl\\:grid-cols-2")).toBeNull()
    expect(screen.getByTestId("product-cost-trend")).toBeTruthy()
  })

  it("shows the empty cost-history text and no chart for empty history", async () => {
    adminGetMock.mockImplementation(async (path: string) => {
      if (path === "/api/admin/products") return { products: [product] }
      if (path.startsWith("/api/admin/products/p1/history")) return { samples: [], windows: [] }
      if (path === "/api/admin/products/p1/pricing") return pricingView
      if (path === "/api/admin/products/p1/sell-prices") return confirmedSellPrices
      if (path === "/api/admin/products/p1/stats") return stats
      if (path === "/api/admin/products/p1/reserve") return null
      throw new Error(`unexpected path: ${path}`)
    })
    await renderPage()
    expect(screen.getByText("مفيش بيانات تكلفة بعد.")).toBeTruthy()
    expect(screen.queryByTestId("product-cost-trend")).toBeNull()
  })

  it("removed the pricing table and waterfall", async () => {
    mockPage()
    const { container } = await renderPage()
    expect(screen.queryByText("ملخص الحماية")).toBeNull()
    expect(screen.queryByText("التسعير حسب الفئة")).toBeNull()
    expect(screen.queryByText("سلسلة التسعير")).toBeNull()
    expect(container.querySelector("tbody")).toBeNull()
  })

  it("passes the sell-price DTO and current cost to the section", async () => {
    mockPage()
    await renderPage()
    expect(screen.getByTestId("sell-price-section")).toBeTruthy()
    expect(sellPriceSectionProps.at(-1)?.sellPrices).toEqual(confirmedSellPrices)
    expect(sellPriceSectionProps.at(-1)?.costValue).toBe(1500)
  })

  it("shows a failure notice instead of the section when pricing cannot load", async () => {
    mockPage({ pricing: "fail" })
    const { container } = await renderPage()
    expect(screen.queryByTestId("sell-price-section")).toBeNull()
    expect(container.textContent).toContain("تعذّر تحميل بيانات التسعير.")
  })

  it("renders a product reached through a percent-encoded id", async () => {
    const encodedProduct = { ...product, id: "mlbb:2719", name: "MLBB 2719" }
    adminGetMock.mockImplementation(async (path: string) => {
      if (path === "/api/admin/products") return { products: [encodedProduct] }
      if (path.startsWith("/api/admin/products/mlbb%3A2719/history")) return { samples: [], windows: [] }
      if (path === "/api/admin/products/mlbb%3A2719/pricing") return pricingView
      if (path === "/api/admin/products/mlbb%3A2719/sell-prices") return confirmedSellPrices
      if (path === "/api/admin/products/mlbb%3A2719/stats") return stats
      if (path === "/api/admin/products/mlbb%3A2719/reserve") return null
      throw new Error(`unexpected path: ${path}`)
    })
    render(
      await ProductDetailPage({
        params: Promise.resolve({ id: "mlbb%3A2719" }),
        searchParams: Promise.resolve({}),
      }),
    )
    expect(screen.getByRole("heading", { name: "MLBB 2719" })).toBeTruthy()
  })

  it("requests history with limit=1000", async () => {
    mockPage()
    await renderPage()
    expect(adminGetMock).toHaveBeenCalledWith("/api/admin/products/p1/history?limit=1000")
  })

  it("renders sell-prices error, stale-cost and ok feedback from query params", async () => {
    mockPage()
    cleanup()
    await renderPage({ error: "sell-prices" })
    expect(screen.getByText("تعذّر حفظ أسعار البيع. تحقق من البيانات وحاول مرة أخرى.")).toBeTruthy()

    cleanup()
    await renderPage({ error: "sell-price-cost-stale" })
    expect(screen.getByText("تكلفة المنتج تغيّرت — أعد تحميل الصفحة قبل تأكيد السعر")).toBeTruthy()

    cleanup()
    await renderPage({ ok: "sell-prices" })
    expect(screen.getByText("تم حفظ أسعار البيع.")).toBeTruthy()
  })
})
