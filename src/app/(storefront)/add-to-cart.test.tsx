// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const nav = vi.hoisted(() => ({ refresh: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh }),
}))

import { AddToCart } from "./add-to-cart"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  nav.refresh.mockClear()
})

describe("AddToCart", () => {
  it("posts the product to /api/cart/items, refreshes, and shows added label", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal("fetch", fetchMock)

    render(<AddToCart productId="prod-1" locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }))

    await waitFor(() => expect(screen.getByRole("button", { name: "Add to cart" }).textContent).toContain("Added"))

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/cart/items",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ productId: "prod-1", quantity: 1 }),
      }),
    )
    expect(nav.refresh).toHaveBeenCalledTimes(1)
  })

  it("shows failure text and does not refresh when the request fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "invalid" }) })
    vi.stubGlobal("fetch", fetchMock)

    render(<AddToCart productId="prod-1" locale="en" />)

    fireEvent.click(screen.getByRole("button", { name: "Add to cart" }))

    await waitFor(() => expect(screen.getByText("Could not add. Try again.")).toBeTruthy())
    expect(nav.refresh).not.toHaveBeenCalled()
  })
})
