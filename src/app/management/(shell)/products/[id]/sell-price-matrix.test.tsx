// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import SellPriceMatrix, { type SellPriceMatrixLevel } from "./sell-price-matrix"

beforeEach(() => {
  if (typeof HTMLDialogElement !== "undefined" && !HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "")
    }
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open")
    }
  }
})

afterEach(() => {
  cleanup()
})

const base: SellPriceMatrixLevel = {
  levelKey: "base",
  title: "أساسي",
  coins: 0,
  recommendedPercent: 1120,
  recommended: { costValue: 1000, reserveValue: 10, profitValue: 220, priceValue: 1230, reservePercent: 100, profitPercent: 2200 },
  confirmed: null,
  limits: { guardMin: -50, guardMax: 150, markupMax: 2000 },
}

const vip: SellPriceMatrixLevel = {
  levelKey: "vip",
  title: "VIP",
  coins: 500,
  recommendedPercent: 1020,
  recommended: { costValue: 1000, reserveValue: 10, profitValue: 90, priceValue: 1100, reservePercent: 100, profitPercent: 900 },
  confirmed: { costValue: 1000, reserveValue: 20, profitValue: 210, priceValue: 1230, reservePercent: 200, profitPercent: 2100 },
  limits: { guardMin: -50, guardMax: 150, markupMax: 2000 },
}

describe("SellPriceMatrix", () => {
  it("shows cost, reserve and profit once, locked by default", () => {
    render(<SellPriceMatrix levels={[base, vip]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    expect(screen.getByTestId("sell-matrix-row-base")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-row-vip")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("1.23")
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("$")
    expect(screen.getByTestId("sell-matrix-price-egp-base").textContent).toContain("ج.م")
    expect(screen.getByTestId("sell-matrix-cost-value-base").textContent).toContain("1.00")
    expect(screen.getByTestId("sell-matrix-cost-value-base").textContent).toContain("$")
    expect(screen.getByTestId("sell-matrix-cost-egp-base").textContent).toContain("ج.م")
    expect(screen.queryByTestId("sell-matrix-cost-share-base")).toBeNull()
    expect(screen.getByTestId("sell-matrix-reserve-base-value").textContent).toContain("0.01")
    expect(screen.getByTestId("sell-matrix-reserve-base-egp").textContent).toContain("ج.م")
    expect(screen.getByTestId("sell-matrix-reserve-base-rate").textContent).toContain("1.00%")
    expect(screen.getByTestId("sell-matrix-markup-base-value").textContent).toContain("0.22")
    expect(screen.getByTestId("sell-matrix-markup-base-rate").textContent).toContain("22.00%")
    expect(screen.getByTestId("sell-matrix-reserve-base-unlock")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-markup-base-unlock")).toBeTruthy()
    expect(screen.queryByTestId("sell-matrix-reserve-base-slider")).toBeNull()
    expect(screen.queryByTestId("sell-matrix-markup-base-slider")).toBeNull()
    expect(screen.queryByTestId("sell-matrix-reserve-base-input")).toBeNull()
    expect(screen.getByTestId("sell-matrix-levels").className).toContain("grid")
    expect(screen.getByTestId("sell-matrix-levels").className).toContain("xl:grid-cols-3")
    expect(screen.getByTestId("sell-matrix-ghost-reserve-base")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-ghost-total-base")).toBeTruthy()
    expect(screen.queryByTestId("sell-matrix-rec-price-base")).toBeNull()
  })

  it("unlocks only one row at a time", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)

    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    expect(screen.getByTestId("sell-matrix-reserve-base-slider")).toBeTruthy()
    expect(screen.getByTestId("sell-matrix-reserve-base-input")).toBeTruthy()
    expect(screen.queryByTestId("sell-matrix-reserve-base-value")).toBeNull()
    expect(screen.queryByTestId("sell-matrix-markup-base-slider")).toBeNull()
    expect(screen.getByTestId("sell-matrix-markup-base-value").textContent).toContain("0.22")

    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-unlock"))
    expect(screen.queryByTestId("sell-matrix-reserve-base-slider")).toBeNull()
    expect(screen.getByTestId("sell-matrix-reserve-base-value").textContent).toContain("0.01")
    expect(screen.getByTestId("sell-matrix-markup-base-slider")).toBeTruthy()

    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-lock"))
    expect(screen.queryByTestId("sell-matrix-markup-base-slider")).toBeNull()
    expect(screen.getByTestId("sell-matrix-markup-base-value").textContent).toContain("0.22")
  })

  it("updates the live values when the guard slider moves", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-reserve-base-slider"), { target: { value: "-50" } })
    expect((screen.getByTestId("sell-matrix-reserve-base-input") as HTMLInputElement).value).toBe("-0.05")
    expect(screen.getByTestId("sell-matrix-cost-value-base").textContent).toContain("1.00")
    expect(screen.getByTestId("sell-matrix-markup-base-value").textContent).toContain("0.22")
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("1.17")
    expect(screen.getByTestId("sell-matrix-reserve-base").getAttribute("data-negative")).toBe("true")
  })

  it("shows implied rate when typing a different reserve amount", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-reserve-base-input"), { target: { value: "0.15" } })
    expect(screen.getByTestId("sell-matrix-reserve-base-rate").textContent).toContain("15.00%")
  })

  it("shows the same 5.00% reserve rate of cost on every level when reservePercent is 500", () => {
    const levels: SellPriceMatrixLevel[] = [
      { levelKey: "a", title: "A", coins: 0, recommendedPercent: 2500, recommended: { costValue: 1000, reserveValue: 50, profitValue: 200, priceValue: 1250, reservePercent: 500, profitPercent: 2000 }, confirmed: null, limits: { guardMin: -50, guardMax: 500, markupMax: 5000 } },
      { levelKey: "b", title: "B", coins: 0, recommendedPercent: 2500, recommended: { costValue: 2000, reserveValue: 100, profitValue: 400, priceValue: 2500, reservePercent: 500, profitPercent: 2000 }, confirmed: null, limits: { guardMin: -100, guardMax: 1000, markupMax: 10000 } },
      { levelKey: "c", title: "C", coins: 0, recommendedPercent: 2500, recommended: { costValue: 3000, reserveValue: 150, profitValue: 600, priceValue: 3750, reservePercent: 500, profitPercent: 2000 }, confirmed: null, limits: { guardMin: -150, guardMax: 1500, markupMax: 15000 } },
    ]
    render(<SellPriceMatrix levels={levels} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    expect(screen.getByTestId("sell-matrix-reserve-a-rate").textContent).toContain("5.00%")
    expect(screen.getByTestId("sell-matrix-reserve-b-rate").textContent).toContain("5.00%")
    expect(screen.getByTestId("sell-matrix-reserve-c-rate").textContent).toContain("5.00%")
    expect(screen.getByTestId("sell-matrix-reserve-a-value").textContent).toContain("0.05")
    expect(screen.getByTestId("sell-matrix-reserve-b-value").textContent).toContain("0.10")
    expect(screen.getByTestId("sell-matrix-reserve-c-value").textContent).toContain("0.15")
  })

  it("updates the live values when the markup slider moves", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-markup-base-slider"), { target: { value: "300" } })
    expect((screen.getByTestId("sell-matrix-markup-base-input") as HTMLInputElement).value).toBe("0.30")
    expect(screen.getByTestId("sell-matrix-price-base").textContent).toContain("1.31")
  })

  it("accepts typed amounts and clamps them to the level limits", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-markup-base-input"), { target: { value: "5" } })
    expect((screen.getByTestId("sell-matrix-markup-base-input") as HTMLInputElement).value).toBe("2.00")

    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-reserve-base-input"), { target: { value: "-9" } })
    expect((screen.getByTestId("sell-matrix-reserve-base-input") as HTMLInputElement).value).toBe("-0.05")
  })

  it("positions the recommended marker on the slider and resets to it", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)

    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    const reserveMarker = screen.getByTestId("sell-matrix-reserve-base-recommended-marker")
    expect(reserveMarker.style.left).toBe("30%")
    expect(reserveMarker.style.marginLeft).toBe("3.2px")
    fireEvent.change(screen.getByTestId("sell-matrix-reserve-base-slider"), { target: { value: "150" } })
    expect((screen.getByTestId("sell-matrix-reserve-base-input") as HTMLInputElement).value).toBe("0.15")
    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-reset"))
    expect((screen.getByTestId("sell-matrix-reserve-base-input") as HTMLInputElement).value).toBe("0.01")

    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-unlock"))
    const markupMarker = screen.getByTestId("sell-matrix-markup-base-recommended-marker")
    expect(markupMarker.style.left).toBe("11%")
    expect(markupMarker.style.marginLeft).toBe("6.24px")
    fireEvent.change(screen.getByTestId("sell-matrix-markup-base-slider"), { target: { value: "500" } })
    expect((screen.getByTestId("sell-matrix-markup-base-input") as HTMLInputElement).value).toBe("0.50")
    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-reset"))
    expect((screen.getByTestId("sell-matrix-markup-base-input") as HTMLInputElement).value).toBe("0.22")
  })

  it("exposes the recommended value on the reset button title", () => {
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    expect(screen.getByTestId("sell-matrix-reserve-base-reset").getAttribute("title")).toContain("0.01")
    fireEvent.click(screen.getByTestId("sell-matrix-markup-base-unlock"))
    expect(screen.getByTestId("sell-matrix-markup-base-reset").getAttribute("title")).toContain("0.22")
  })

  it("submits the exact draft after a confirmation dialog", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<SellPriceMatrix levels={[base]} currency="USD" egpRate={48.5} onSubmit={onSubmit} />)
    const row = screen.getByTestId("sell-matrix-row-base")
    const dialog = row.querySelector("dialog") as HTMLDialogElement
    fireEvent.click(within(row).getByRole("button", { name: "تأكيد" }))
    expect(dialog.getAttribute("open")).not.toBeNull()
    expect(within(dialog).getByText("الهامش")).toBeTruthy()

    fireEvent.click(screen.getByTestId("sell-matrix-reserve-base-unlock"))
    fireEvent.change(screen.getByTestId("sell-matrix-reserve-base-slider"), { target: { value: "-50" } })
    fireEvent.submit(within(dialog).getByTestId("sell-matrix-modal-submit-base").closest("form") as HTMLFormElement)

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toEqual({
      levelKey: "base",
      costValue: 1000,
      reserveValue: -50,
      profitValue: 220,
      priceValue: 1170,
    })
    expect(dialog.getAttribute("open")).toBeNull()
  })

  it("disables the confirm button when the draft equals the confirmed split", () => {
    render(<SellPriceMatrix levels={[vip]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    const button = screen.getByTestId("sell-matrix-confirm-vip") as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })

  it("renders the empty state without rows", () => {
    render(<SellPriceMatrix levels={[]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    expect(screen.getByTestId("sell-matrix-empty")).toBeTruthy()
  })

  it("falls back to implied rates when stored rates are not finite", () => {
    const level: SellPriceMatrixLevel = {
      levelKey: "nan-rate",
      title: "NaN rate",
      coins: 0,
      recommendedPercent: 2500,
      recommended: {
        costValue: 1000,
        reserveValue: 50,
        profitValue: 200,
        priceValue: 1250,
        reservePercent: Number.NaN,
        profitPercent: Number.NaN,
      },
      confirmed: null,
      limits: { guardMin: -50, guardMax: 500, markupMax: 5000 },
    }
    render(<SellPriceMatrix levels={[level]} currency="USD" egpRate={48.5} onSubmit={vi.fn()} />)
    expect(screen.getByTestId("sell-matrix-reserve-nan-rate-rate").textContent).not.toContain("NaN")
    expect(screen.getByTestId("sell-matrix-reserve-nan-rate-rate").textContent).toContain("5.00%")
    expect(screen.getByTestId("sell-matrix-markup-nan-rate-rate").textContent).not.toContain("NaN")
    expect(screen.getByTestId("sell-matrix-markup-nan-rate-rate").textContent).toContain("20.00%")
  })
})
