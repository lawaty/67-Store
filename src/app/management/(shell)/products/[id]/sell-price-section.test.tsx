// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { ProductPricingViewDto, ProductSellPricesDto } from "@/api/contracts"
import { ProductSellPriceSection } from "./sell-price-section"

const saveProductSellPriceMock = vi.fn()

vi.mock("./actions", () => ({
  saveProductSellPrices: vi.fn(),
  saveProductSellPrice: (...args: unknown[]) => saveProductSellPriceMock(...args),
}))

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  saveProductSellPriceMock.mockReset()
  if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "")
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open")
    }
  }
})

const view: ProductPricingViewDto = {
  productId: "p1",
  bandId: null,
  pricing: { markupMultiplierPercent: 12500, markupAdjustmentPercent: 250, guardExempt: false },
  maxEffectivePercent: 20000,
  costEgp: { value: 48500, currency: "EGP" },
  guard: { passThroughPercent: 800, capPercent: 1500, floorPercent: 1000, baseReservePercent: 500, marketEgpPerUsdtValue: 4850, wacEgpPerUsdtValue: 4700, guardPercent: 120 },

  tiers: [
    {
      key: "base",
      title: "أساسي",
      coins: 0,
      layer: "base",
      resolvedPercent: 1000,
      effectivePercent: 1120,
      price: { value: 1234, currency: "USD" },
      egp: { value: 59849, currency: "EGP" },
      coinsOut: 10,
      trace: {
        v: 1,
        inputs: { costValue: 1000, resolvedPercent: 1000, markupLayer: "base", markupMultiplierPercent: 12500, markupAdjustmentPercent: 250, guardPercent: 120, maxEffectivePercent: 20000 },
        steps: [],
        effectivePercent: 1120,
        finalPriceValue: 1234,
        guardSurchargeValue: 12,
      },
      recommended: { costValue: 1000, reserveValue: 10, markupValue: 220, priceValue: 1230, reservePercent: 100, profitPercent: 2200 },
    },
    {
      key: "vip",
      title: "VIP",
      coins: 500,
      layer: "vip",
      resolvedPercent: 900,
      effectivePercent: 1020,
      price: { value: 1100, currency: "USD" },
      egp: { value: 53350, currency: "EGP" },
      coinsOut: 12,
      trace: {
        v: 1,
        inputs: { costValue: 1000, resolvedPercent: 900, markupLayer: "vip", markupMultiplierPercent: 12500, markupAdjustmentPercent: 250, guardPercent: 120, maxEffectivePercent: 20000 },
        steps: [],
        effectivePercent: 1020,
        finalPriceValue: 1100,
        guardSurchargeValue: 10,
      },
      recommended: { costValue: 1000, reserveValue: 10, markupValue: 90, priceValue: 1100, reservePercent: 100, profitPercent: 900 },
    },
  ],
}

const confirmed: ProductSellPricesDto = {
  costValue: 1000,
  currency: "USD",
  prices: [
    { levelKey: "base", costValue: 1000, reservePercent: 200, profitPercent: 2100, reserveValue: 20, profitValue: 210, priceValue: 1230, currency: "USD", confirmedAt: "2026-11-10T10:00:00Z" },
  ],
}

describe("ProductSellPriceSection", () => {
  it("renders every level with its sell price and controls", () => {
    render(<ProductSellPriceSection productId="p1" view={view} sellPrices={confirmed} costValue={1000} />)

    expect(screen.getByTestId("sell-matrix-row-base")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-row-vip")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("1.23")
    expect(screen.getByTestId("sell-matrix-price-vip").textContent).toContain("1.10")
    expect(screen.getByTestId("sell-matrix-reserve-base-value").textContent).toContain("$")
    expect(screen.getByTestId("sell-matrix-markup-base-value").textContent).toContain("$")
    expect(screen.queryByTestId("sell-matrix-reserve-base-slider")).toBeNull()
    expect(screen.queryByTestId("sell-matrix-markup-base-slider")).toBeNull()
    expect(screen.getByTestId("sell-matrix-cost-value-base").textContent).toContain("$")
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("$")
    expect(screen.queryByTestId("sell-matrix-rec-price-base")).toBeNull()
  })

  it("shows the unsellable notice when nothing is confirmed", () => {
    render(<ProductSellPriceSection productId="p1" view={view} sellPrices={{ costValue: 1000, currency: "USD", prices: [] }} costValue={1000} />)
    expect(screen.getByText("لا توجد أسعار منشورة لهذا المنتج بعد — الواجهة العامة تعرض الأسعار المنشورة فقط.")).toBeTruthy()
  })

  it("submits the recommended draft for an unconfirmed level", async () => {
    saveProductSellPriceMock.mockResolvedValue(undefined)
    render(<ProductSellPriceSection productId="p1" view={view} sellPrices={{ costValue: 1000, currency: "USD", prices: [] }} costValue={1000} />)
    const row = screen.getByTestId("sell-matrix-row-base")
    const dialog = row.querySelector("dialog") as HTMLDialogElement
    fireEvent.click(within(row).getByRole("button", { name: "تأكيد" }))
    expect(dialog.getAttribute("open")).not.toBeNull()
    fireEvent.submit(within(dialog).getByTestId("sell-matrix-modal-submit-base").closest("form") as HTMLFormElement)
    await waitFor(() => expect(saveProductSellPriceMock).toHaveBeenCalled())
    expect(saveProductSellPriceMock.mock.calls[0][0]).toBe("p1")
    expect(saveProductSellPriceMock.mock.calls[0][1]).toEqual({
      levelKey: "base",
      costValue: 1000,
      reserveValue: 10,
      profitValue: 220,
      priceValue: 1230,
    })
    expect(dialog.getAttribute("open")).toBeNull()
  })

  it("passes a negative guard through to the action", async () => {
    saveProductSellPriceMock.mockResolvedValue(undefined)
    render(<ProductSellPriceSection productId="p1" view={view} sellPrices={{ costValue: 1000, currency: "USD", prices: [] }} costValue={1000} />)
    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-reserve-base-slider"), { target: { value: "-50" } })
    expect((screen.getByTestId("sell-matrix-reserve-base-input") as HTMLInputElement).value).toBe("-0.05")
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("1.17")

    const row = screen.getByTestId("sell-matrix-row-base")
    const dialog = row.querySelector("dialog") as HTMLDialogElement
    fireEvent.click(within(row).getByRole("button", { name: "تأكيد" }))
    fireEvent.submit(within(dialog).getByTestId("sell-matrix-modal-submit-base").closest("form") as HTMLFormElement)
    await waitFor(() => expect(saveProductSellPriceMock).toHaveBeenCalled())
    expect(saveProductSellPriceMock.mock.calls[0][1]).toMatchObject({ reserveValue: -50, priceValue: 1170 })
  })

  it("lists recommended prices in the bulk confirmation dialog", () => {
    const { container } = render(<ProductSellPriceSection productId="p1" view={view} sellPrices={confirmed} costValue={1000} />)
    const dialogs = Array.from(container.querySelectorAll("dialog")) as HTMLDialogElement[]
    const bulkDialog = dialogs.find((d) => d.textContent?.includes("سيتم نشر السعر المحسوب لكل فئة كما يلي:"))
    expect(bulkDialog).toBeTruthy()
    expect(bulkDialog?.textContent).toContain("أساسي")
    expect(bulkDialog?.textContent).toContain("VIP")
    expect(bulkDialog?.textContent).toContain("1.23")
    expect(bulkDialog?.textContent).toContain("1.10")
    expect(bulkDialog?.textContent).toContain("نشر كل المستويات")
    const bulkForm = bulkDialog?.querySelector("form") as HTMLFormElement
    expect((bulkForm.querySelector('input[name="id"]') as HTMLInputElement).value).toBe("p1")
    expect(bulkForm.querySelector('input[name="levelKey"]')).toBeNull()
    expect(within(bulkDialog as HTMLElement).getByTestId("sell-prices-bulk-confirm")).toBeTruthy()
  })

  it("renders the empty state without a bulk action when there are no tiers", () => {
    render(
      <ProductSellPriceSection
        productId="p1"
        view={{ ...view, tiers: [] }}
        sellPrices={null}
        costValue={1000}
      />,
    )
    expect(screen.getByTestId("sell-matrix-empty")).toBeTruthy()
    expect(screen.queryByText("تعيين كل الفئات كموصى به")).toBeNull()
  })
})
