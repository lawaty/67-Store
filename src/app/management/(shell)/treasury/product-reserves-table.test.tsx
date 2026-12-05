// @vitest-environment jsdom
import React from "react"
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { ProductReserveSummaryDto } from "@/api/contracts"

vi.mock("./actions", () => ({ adjustProductReserveFromTreasury: vi.fn() }))
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: any) => <a href={href} {...props}>{children}</a> }))

import { ProductReservesTable } from "./product-reserves-table"

afterEach(() => cleanup())

const reserves: ProductReserveSummaryDto[] = [
  { productId: "p1", productName: "86 Diamonds", currency: "EGP", balanceValue: 5000, ceilingValue: 10000, headroomValue: 5000, overflowTotalValue: 200 },
  { productId: "p2", productName: "172 Diamonds", currency: "EGP", balanceValue: 0, ceilingValue: 20000, headroomValue: 20000, overflowTotalValue: 0 },
]

describe("ProductReservesTable", () => {
  it("renders rows and actions", () => {
    const { container } = render(<ProductReservesTable reserves={reserves} />)
    expect(container.textContent).toContain("احتياطي المنتجات")
    expect(container.textContent).toContain("86 Diamonds")
    expect(container.textContent).toContain("172 Diamonds")
    expect(screen.getAllByRole("link", { name: "فتح المنتج" })[0].getAttribute("href")).toBe("/management/products/p1")
    expect(screen.getAllByRole("button", { name: "تعديل" }).length).toBeGreaterThan(0)
    expect(container.textContent).toContain("2")
  })

  it("renders empty state", () => {
    const { container } = render(<ProductReservesTable reserves={[]} />)
    expect(container.textContent).toContain("لا توجد منتجات.")
  })

  it("renders adjust form controls in modal", () => {
    const { container } = render(<ProductReservesTable reserves={reserves} />)
    const selects = container.querySelectorAll("select[name='action']")
    expect(selects.length).toBeGreaterThan(0)
    const values = container.querySelectorAll("input[name='value']")
    expect(values[0].getAttribute("type")).toBe("number")
    expect(values[0].getAttribute("step")).toBe("0.01")
    expect(values[0].getAttribute("min")).toBe("0.01")
    const notes = container.querySelectorAll("input[name='note']")
    expect(notes[0].getAttribute("maxLength")).toBe("255")
  })
})
