// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest"
import { render, cleanup } from "@testing-library/react"

vi.mock("./actions", () => ({ createManualOrder: vi.fn() }))

import { ManualOrderModal } from "./manual-order-modal"

afterEach(() => {
  cleanup()
})

describe("ManualOrderModal", () => {
  it("renders product options and the create button", () => {
    const { container } = render(
      <ManualOrderModal products={[{ id: "p1", name: "منتج 1" }, { id: "p2", name: "منتج 2" }]} />,
    )

    expect(container.querySelector("dialog")).not.toBeNull()
    expect(container.textContent).toContain("الطلب اليدوي")
    expect(container.textContent).toContain("إنشاء الطلب")

    const product = container.querySelector<HTMLSelectElement>('select[name="productId"]')
    expect(product).not.toBeNull()
    expect(Array.from(product!.options).map((o) => [o.value, o.textContent])).toEqual([
      ["", "اختر منتج"],
      ["p1", "منتج 1"],
      ["p2", "منتج 2"],
    ])

    expect(container.querySelector('input[name="clientId"]')).not.toBeNull()
    expect(container.querySelector('input[name="userId"]')).not.toBeNull()
    expect(container.querySelector('input[name="serverId"]')).not.toBeNull()
    expect(container.querySelector('input[name="playerName"]')).not.toBeNull()
  })
})
