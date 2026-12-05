// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminPromoDto } from "@/api/contracts"
import { PromoListTable } from "./promo-list-table"

vi.mock("./actions", () => ({ togglePromo: vi.fn() }))
vi.mock("@/app/submit-button", () => ({
  SubmitButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}))

afterEach(() => cleanup())

function makePromo(overrides: Partial<AdminPromoDto> & { id: string; code: string }): AdminPromoDto {
  return {
    id: overrides.id,
    code: overrides.code,
    kind: overrides.kind ?? "PERCENT",
    percent: Object.prototype.hasOwnProperty.call(overrides, "percent") ? (overrides.percent as number | null) : 1000,
    amountValue: overrides.amountValue ?? null,
    amountEgpValue: overrides.amountEgpValue ?? null,
    uses: overrides.uses ?? 0,
    maxUses: Object.prototype.hasOwnProperty.call(overrides, "maxUses") ? (overrides.maxUses as number | null) : 10,
    expiresAt: Object.prototype.hasOwnProperty.call(overrides, "expiresAt") ? (overrides.expiresAt as string | null) : null,
    active: overrides.active ?? true,
  }
}

const promos: AdminPromoDto[] = [
  makePromo({ id: "1", code: "SAVE10", kind: "PERCENT", percent: 1000, uses: 2, active: true }),
  makePromo({ id: "2", code: "FLAT5", kind: "FIXED", amountEgpValue: 500, uses: 5, active: false, maxUses: null }),
  makePromo({ id: "3", code: "NEWUSER", kind: "PERCENT", percent: 2000, uses: 0, active: true, expiresAt: "2026-12-01T00:00:00Z" }),
]

describe("PromoListTable", () => {
  it("renders rows", () => {
    render(<PromoListTable promos={promos} />)
    expect(screen.getAllByText("SAVE10").length).toBeGreaterThan(0)
    expect(screen.getAllByText("FLAT5").length).toBeGreaterThan(0)
    expect(screen.getAllByText("NEWUSER").length).toBeGreaterThan(0)
  })

  it("filters by code search", () => {
    render(<PromoListTable promos={promos} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "FLAT" } })
    expect(screen.getAllByText("FLAT5").length).toBeGreaterThan(0)
    expect(screen.queryByText("SAVE10")).toBeNull()
    expect(screen.queryByText("NEWUSER")).toBeNull()
  })

  it("narrows by status filter", () => {
    render(<PromoListTable promos={promos} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const status = selects.find((s) => Array.from(s.options).some((o) => o.value === "inactive"))
    expect(status).toBeTruthy()
    fireEvent.change(status!, { target: { value: "inactive" } })
    expect(screen.queryByText("SAVE10")).toBeNull()
    expect(screen.getAllByText("FLAT5").length).toBeGreaterThan(0)
    expect(screen.queryByText("NEWUSER")).toBeNull()
  })

  it("sorts by usages when usages header clicked", () => {
    render(<PromoListTable promos={promos} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("الاستخدامات"))!
    fireEvent.click(th)
    const names = Array.from(document.querySelectorAll("tbody td:first-child"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(names[0]).toContain("NEWUSER")
    fireEvent.click(th)
    const descNames = Array.from(document.querySelectorAll("tbody td:first-child"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(descNames[0]).toContain("FLAT5")
  })

  it("renders mobile card content", () => {
    const { container } = render(<PromoListTable promos={promos} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(container.querySelector(".table-cards")!.textContent).toContain("SAVE10")
  })
})
