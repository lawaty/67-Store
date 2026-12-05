// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen, within } from "@testing-library/react"
import type { ProductReserveViewDto } from "@/api/contracts"
import { ProductReserveSection } from "./reserve-section"

vi.mock("./actions", () => ({
  saveProductReserveCeiling: vi.fn(),
  adjustProductReserve: vi.fn(),
}))

afterEach(() => {
  cleanup()
})

const baseView: ProductReserveViewDto = {
  productId: "p1",
  currency: "EGP",
  ceilingValue: 20_000,
  defaultCeilingValue: 20_000,
  isCustomCeiling: false,
  balanceValue: 5_000,
  headroomValue: 15_000,
  overflowTotalValue: 1_250,
  movements: [],
}

function egpMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("ar-EG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value / 1000)
}

function hasMoney(value: number, currency: string) {
  const expected = egpMoney(value, currency).replace(/\s+/g, " ").trim()
  return (_content: string, element: Element | null) =>
    element?.tagName.toLowerCase() !== "script" &&
    element?.textContent?.replace(/\s+/g, " ").trim() === expected
}

describe("ProductReserveSection", () => {
  it("renders the four KPI values and the custom/default ceiling label", () => {
    render(<ProductReserveSection productId="p1" view={baseView} />)

    expect(screen.getByText("الرصيد")).toBeTruthy()
    expect(screen.getByText("السقف")).toBeTruthy()
    expect(screen.getByText("المتاح حتى السقف")).toBeTruthy()
    expect(screen.getByText("إجمالي الفائض المحوّل للربح")).toBeTruthy()
    expect(screen.getAllByText(hasMoney(20_000, "EGP")).length).toBeGreaterThan(0)
    expect(screen.getByText(hasMoney(5_000, "EGP"))).toBeTruthy()
    expect(screen.getByText(hasMoney(15_000, "EGP"))).toBeTruthy()
    expect(screen.getByText(hasMoney(1_250, "EGP"))).toBeTruthy()
    expect(screen.getByText("افتراضي (2× التكلفة)")).toBeTruthy()

    cleanup()
    render(<ProductReserveSection productId="p1" view={{ ...baseView, isCustomCeiling: true, ceilingValue: 30_000 }} />)
    expect(screen.getByText("مخصص")).toBeTruthy()
  })

  it("renders the reset form that submits an empty ceiling field", () => {
    render(<ProductReserveSection productId="p1" view={baseView} />)
    const resetButton = screen.getByRole("button", { name: "إعادة الافتراضي (2× التكلفة)" })
    const form = resetButton.closest("form") as HTMLFormElement
    expect(form).toBeTruthy()
    const hidden = within(form).getByDisplayValue("") as HTMLInputElement
    expect(hidden).toBeTruthy()
    expect(hidden.getAttribute("name")).toBe("ceiling")
    expect(hidden.getAttribute("type")).toBe("hidden")
  })

  it("renders the adjust form controls for action, value, and note", () => {
    render(<ProductReserveSection productId="p1" view={baseView} />)
    const submit = screen.getByRole("button", { name: "تنفيذ", hidden: true })
    const form = submit.closest("form") as HTMLFormElement
    const action = form.querySelector('select[name="action"]') as HTMLSelectElement
    const value = form.querySelector('input[name="value"]') as HTMLInputElement
    const note = form.querySelector('input[name="note"]') as HTMLInputElement

    expect(form).toBeTruthy()
    expect(action).toBeTruthy()
    expect(action.tagName).toBe("SELECT")
    expect(within(action).getByText("إيداع")).toBeTruthy()
    expect(within(action).getByText("تحرير")).toBeTruthy()
    expect(value).toBeTruthy()
    expect(value.getAttribute("type")).toBe("number")
    expect(note).toBeTruthy()
    expect(note.getAttribute("maxLength")).toBe("255")
  })
  it("keeps the ceiling and adjust forms inside hidden dialogs and the reset form inline", () => {
    render(<ProductReserveSection productId="p1" view={baseView} />)

    // Visible triggers for the two hidden forms.
    expect(screen.getByRole("button", { name: "تعديل" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "حركة يدوية" })).toBeTruthy()

    // Ceiling form is inside a dialog.
    const ceilingForm = screen.getByLabelText("السقف (EGP)").closest("form") as HTMLFormElement
    expect(ceilingForm).toBeTruthy()
    expect(ceilingForm.closest("dialog")).toBeTruthy()

    // Manual-adjust form is inside a dialog.
    const adjustForm = screen.getByRole("button", { name: "تنفيذ", hidden: true }).closest("form") as HTMLFormElement
    expect(adjustForm).toBeTruthy()
    expect(adjustForm.closest("dialog")).toBeTruthy()

    // Reset is a one-click inline action, not a dialog.
    const resetForm = screen.getByRole("button", { name: "إعادة الافتراضي (2× التكلفة)" }).closest("form") as HTMLFormElement
    expect(resetForm).toBeTruthy()
    expect(resetForm.closest("dialog")).toBeNull()
  })

})
