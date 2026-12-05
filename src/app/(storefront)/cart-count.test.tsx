// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, render, screen, waitFor } from "@testing-library/react"

import { CartCount } from "./cart-count"
import { CART_UPDATED_EVENT } from "./cart-events"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("CartCount", () => {
  it("renders the cart link with a badge when the cart has items", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ totalQuantity: 3 }),
    })
    vi.stubGlobal("fetch", fetchMock)

    render(<CartCount locale="en" />)

    await waitFor(() => expect(screen.getByText("3")).toBeTruthy())
    expect(screen.getByRole("link", { name: "View cart (3)" })).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith("/api/cart", { cache: "no-store" })
  })

  it("updates the badge when the cart update event fires", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ totalQuantity: 3 }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ totalQuantity: 5 }) })
    vi.stubGlobal("fetch", fetchMock)

    render(<CartCount locale="en" />)
    await waitFor(() => expect(screen.getByText("3")).toBeTruthy())

    await act(async () => {
      window.dispatchEvent(new Event(CART_UPDATED_EVENT))
    })

    await waitFor(() => expect(screen.getByText("5")).toBeTruthy())
    expect(screen.getByRole("link", { name: "View cart (5)" })).toBeTruthy()
  })

  it("renders the link without a badge when fetch fails", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("network"))
    vi.stubGlobal("fetch", fetchMock)

    render(<CartCount locale="en" />)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const link = screen.getByRole("link", { name: "View cart" })
    expect(link).toBeTruthy()
    expect(screen.queryByText("3")).toBeNull()
  })
})
