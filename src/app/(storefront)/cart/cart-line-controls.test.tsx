// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"

const nav = vi.hoisted(() => ({ refresh: vi.fn() }))
const cartEvents = vi.hoisted(() => ({ notifyCartUpdated: vi.fn() }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh }),
}))

vi.mock("../cart-events", () => ({
  notifyCartUpdated: cartEvents.notifyCartUpdated,
}))

import { CartLineControls } from "./cart-line-controls"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  nav.refresh.mockClear()
  cartEvents.notifyCartUpdated.mockClear()
})

describe("CartLineControls", () => {
  it("posts the incremented quantity on +", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal("fetch", fetchMock)

    render(<CartLineControls productId="prod 1" quantity={2} locale="en" />)
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }))

    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith("/api/cart/items/prod%201", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quantity: 3 }),
    })
    expect(cartEvents.notifyCartUpdated).toHaveBeenCalledTimes(1)
  })

  it("disables decrease at quantity 1", () => {
    render(<CartLineControls productId="prod-1" quantity={1} locale="en" />)
    expect(screen.getByRole("button", { name: "Decrease quantity" }).hasAttribute("disabled")).toBe(true)
  })

  it("sends DELETE on remove", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })
    vi.stubGlobal("fetch", fetchMock)

    render(<CartLineControls productId="prod-1" quantity={2} locale="en" />)
    fireEvent.click(screen.getByRole("button", { name: "Remove" }))

    await waitFor(() => expect(nav.refresh).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith("/api/cart/items/prod-1", { method: "DELETE" })
    expect(cartEvents.notifyCartUpdated).toHaveBeenCalledTimes(1)
  })

  it("shows an error and does not refresh on failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) })
    vi.stubGlobal("fetch", fetchMock)

    render(<CartLineControls productId="prod-1" quantity={2} locale="en" />)
    fireEvent.click(screen.getByRole("button", { name: "Increase quantity" }))

    await waitFor(() => expect(screen.getByText("Could not update cart. Try again.")).toBeTruthy())
    expect(nav.refresh).not.toHaveBeenCalled()
    expect(cartEvents.notifyCartUpdated).not.toHaveBeenCalled()
  })
})
